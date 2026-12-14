export interface WorkspaceDto {
  id: string;
  name: string;
  key: string;
  role: "OWNER" | "MEMBER";
}
