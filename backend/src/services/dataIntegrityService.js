import { BoardShare, MediaAsset, VisionBoard, VisionTheme } from '../models/index.js';

/**
 * Soft-deletes a VisionBoard owned by `ownerId`, archives its VisionThemes,
 * and revokes active BoardShares while preserving reusable MediaAssets.
 */
export async function softDeleteBoard({ boardId, ownerId }) {
  const now = new Date();
  const board = await VisionBoard.findOneAndUpdate(
    { _id: boardId, owner: ownerId, status: { $ne: 'deleted' } },
    { $set: { status: 'deleted', visibility: 'private', deletedAt: now } },
    { returnDocument: 'after' }
  );

  if (!board) {
    return null;
  }

  const [themeResult, shareResult] = await Promise.all([
    VisionTheme.updateMany({ board: board._id, owner: ownerId }, { $set: { status: 'archived' } }),
    BoardShare.updateMany(
      { board: board._id, owner: ownerId, isActive: true },
      { $set: { isActive: false, revokedAt: now } }
    ),
  ]);

  return {
    board,
    archivedThemes: themeResult.modifiedCount,
    revokedShares: shareResult.modifiedCount,
  };
}

/**
 * Removes a MediaAsset owned by `ownerId` and cleans up references inside
 * VisionBoard.elements and VisionTheme.imageAssets so no silent broken links remain.
 */
export async function deleteMediaAssetSafely({ assetId, ownerId }) {
  const asset = await MediaAsset.findOne({ _id: assetId, owner: ownerId });
  if (!asset) {
    return null;
  }

  const [boardResult, themeResult] = await Promise.all([
    VisionBoard.updateMany(
      { owner: ownerId, 'elements.assetId': asset._id },
      {
        $set: {
          'elements.$[elem].assetId': null,
          'elements.$[elem].metadata.assetRemoved': true,
        },
      },
      { arrayFilters: [{ 'elem.assetId': asset._id }] }
    ),
    VisionTheme.updateMany(
      { owner: ownerId, imageAssets: asset._id },
      { $pull: { imageAssets: asset._id } }
    ),
  ]);

  await MediaAsset.deleteOne({ _id: asset._id, owner: ownerId });

  return {
    deletedAssetId: asset._id,
    updatedBoards: boardResult.modifiedCount,
    updatedThemes: themeResult.modifiedCount,
  };
}
