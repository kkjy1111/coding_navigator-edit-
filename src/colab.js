// Colab helpers for the "코드를 작성할 Colab 파일 만들기" drawer (src/colab-step.js).
// The student opens a blank Colab notebook and renames it to the file name shown in the drawer.
// (Colab's new-notebook address cannot set a name, and the site no longer creates files in Google Drive.)

export const COLAB_NEW_URL = 'https://colab.research.google.com/#create=true'

/** "[제목]_학번이름", without characters that file names cannot have. */
export function colabFileName(title, who) {
  const clean = (text) => text.replace(/[\\/:*?"<>|]/g, ' ').replace(/\s+/g, ' ').trim()
  return `[${clean(title)}]_${clean(who)}`
}
