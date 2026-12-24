export type ThemePreference = 'dark' | 'light' | 'system';
export function normalizeTheme(value: string | null): ThemePreference {
  return value === 'light' || value === 'system' ? value : 'dark';
}
export function resolveTheme(preference: ThemePreference, systemDark: boolean): 'dark' | 'light' {
  return preference === 'system' ? (systemDark ? 'dark' : 'light') : preference;
}
export function activeNavigation(path: string, links: readonly string[], root: string): string | undefined {
  return links.filter(href => path === href || (href !== root && path.startsWith(href + '/')))
    .sort((a,b) => b.length - a.length)[0];
}
export type ImportPreviewInput = { content: string; mapping: string };
export function isCurrentImportPreview(preview: ImportPreviewInput | null, content: string, mapping: string): boolean {
  return !!preview && !!content.trim() && preview.content === content && preview.mapping === mapping;
}
