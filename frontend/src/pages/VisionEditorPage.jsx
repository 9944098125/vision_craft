import { useParams } from 'react-router-dom';
import { VisionEditor } from '@/features/editor/VisionEditor';

export function VisionEditorPage() {
  const { boardId } = useParams();
  return <VisionEditor boardId={boardId} />;
}

export default VisionEditorPage;
