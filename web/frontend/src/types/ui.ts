export interface ImageFile {
  id: string;
  name: string;
  path: string;
  size: number;
  width: number;
  height: number;
  format: string;
  file: File;
  objectUrl: string;
}

export interface EditorState {
  files: ImageFile[];
  activeFileId: string | null;
  viewMode: 'original' | 'processed';
  showMask: boolean;
  activeTool: 'pan' | 'ruler';
  zoom: number;
}
