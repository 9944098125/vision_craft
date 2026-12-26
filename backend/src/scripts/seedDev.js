import bcrypt from 'bcryptjs';
import { connectDatabase, disconnectDatabase } from '../config/database.js';
import { env } from '../config/env.js';
import { logger } from '../config/logger.js';
import { BoardShare, MediaAsset, User, VisionBoard, VisionTheme } from '../models/index.js';
import { generateShareToken, hashToken } from '../utils/crypto.js';

const DEV_EMAIL = 'demo@visioncraft.local';
const isReset = process.argv.includes('--reset');

async function seed() {
  if (env.isProduction) {
    throw new Error('Refusing to run development seed script in production.');
  }

  if (!env.MONGODB_URI) {
    throw new Error('MONGODB_URI must be set in backend/.env to run the development seed script.');
  }

  const connection = await connectDatabase();
  if (!connection.connected) {
    throw new Error('Could not connect to MongoDB for seeding.');
  }

  try {
    if (isReset) {
      const existing = await User.findOne({ email: DEV_EMAIL });
      if (existing) {
        await Promise.all([
          BoardShare.deleteMany({ owner: existing._id }),
          VisionTheme.deleteMany({ owner: existing._id }),
          VisionBoard.deleteMany({ owner: existing._id }),
          MediaAsset.deleteMany({ owner: existing._id }),
          User.deleteOne({ _id: existing._id }),
        ]);
        logger.info('Removed seeded development records for demo@visioncraft.local');
      } else {
        logger.info('No seeded development records found to remove');
      }
      return;
    }

    const placeholderHash = await bcrypt.hash('DevOnly!Placeholder#2027', 10);

    const user = await User.findOneAndUpdate(
      { email: DEV_EMAIL },
      {
        $setOnInsert: {
          name: 'VisionCraft Demo',
          email: DEV_EMAIL,
          passwordHash: placeholderHash,
          role: 'user',
          status: 'active',
          emailVerified: false,
          preferences: {
            theme: 'light',
            defaultBoardVisibility: 'private',
            defaultTargetYear: 2027,
            language: 'en',
            timezone: 'UTC',
          },
        },
      },
      { upsert: true, returnDocument: 'after' }
    );

    const asset = await MediaAsset.findOneAndUpdate(
      { publicId: 'visioncraft/dev/sample-studio' },
      {
        $setOnInsert: {
          owner: user._id,
          originalName: 'sample-studio.jpg',
          publicId: 'visioncraft/dev/sample-studio',
          secureUrl: 'https://res.cloudinary.com/demo/image/upload/sample.jpg',
          thumbnailUrl: 'https://res.cloudinary.com/demo/image/upload/w_400/sample.jpg',
          resourceType: 'image',
          format: 'jpg',
          mimeType: 'image/jpeg',
          size: 245760,
          dimensions: { width: 1200, height: 800 },
          source: 'external',
          provider: 'cloudinary',
          metadata: { alt: 'Sample sunlit studio', tags: ['studio', 'seed'] },
        },
      },
      { upsert: true, returnDocument: 'after' }
    );

    const board = await VisionBoard.findOneAndUpdate(
      { owner: user._id, title: '2027 Seeded Focus Board' },
      {
        $setOnInsert: {
          owner: user._id,
          title: '2027 Seeded Focus Board',
          description: 'Idempotent development board created by seedDev.js.',
          targetYear: 2027,
          visibility: 'private',
          status: 'active',
          elements: [
            {
              id: 'seed-headline',
              type: 'text',
              x: 40,
              y: 40,
              width: 520,
              height: 60,
              rotation: 0,
              zIndex: 2,
              opacity: 1,
              content: { text: 'Year of Quiet Momentum' },
              styles: { fontFamily: 'Poppins', fontSize: 32, fontWeight: 800, color: '#1c1917' },
            },
            {
              id: 'seed-image',
              type: 'image',
              x: 40,
              y: 120,
              width: 320,
              height: 210,
              rotation: 0,
              zIndex: 1,
              opacity: 1,
              assetId: asset._id,
              content: { url: asset.secureUrl, caption: 'Deep creative mornings' },
            },
          ],
        },
      },
      { upsert: true, returnDocument: 'after' }
    );

    await VisionTheme.findOneAndUpdate(
      { board: board._id, slug: 'deep-creative-work' },
      {
        $setOnInsert: {
          board: board._id,
          owner: user._id,
          name: 'Deep Creative Work',
          slug: 'deep-creative-work',
          category: 'Creativity',
          goal: 'Protect two focused creative hours every morning.',
          sceneDescription: 'Warm morning sunlight across a calm minimalist desk.',
          caption: 'Focused craft',
          imageAssets: [asset._id],
          position: 0,
          status: 'active',
        },
      },
      { upsert: true, returnDocument: 'after' }
    );

    const existingShare = await BoardShare.findOne({ board: board._id });
    if (!existingShare) {
      const tokenHash = hashToken(generateShareToken());
      await BoardShare.create({
        board: board._id,
        owner: user._id,
        tokenHash,
        permission: 'read-only',
        isActive: false,
      });
    }

    logger.info('Development seed completed idempotently', { email: DEV_EMAIL });
  } finally {
    await disconnectDatabase();
  }
}

seed().catch((error) => {
  logger.error('Seed script failed', { message: error.message });
  process.exit(1);
});
