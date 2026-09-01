export { useProjects } from './model/use-projects'
export { useEditor } from './model/use-editor'
export { createProject, versionDownloadHref } from './api/client/services/project.service'
export type { ProjectDto, ProjectListItemDto, VersionDto } from './api/client/services/project.service'
export { EditorSidebar } from './ui/editor-sidebar'
export { UploadDropzone } from './ui/upload-dropzone'
// Task 9 creates these ./ui/* components; uncomment these exports there.
// export { EditorWorkspace } from './ui/editor-workspace'
// export { EditorChat } from './ui/editor-chat'
