import { useEffect, useRef } from 'react';
import { Bold, Italic, List, ListOrdered, Underline } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { RICH_CLAUSE_PREFIX } from '@/data/contracts';

const safeRichHtml = (html: string) => html.replace(/<!--[\s\S]*?-->/g, '').replace(/<(\/?)(([a-z0-9]+)\b[^>]*)>/gi, (tag, closing: string, _attrs: string, name: string) => {
  const normalized = name.toLowerCase();
  if (!['b', 'strong', 'i', 'em', 'u', 'p', 'br', 'ul', 'ol', 'li'].includes(normalized)) return '';
  return normalized === 'br' ? '<br>' : `<${closing}${normalized}>`;
});
const escapeHtml = (text: string) => text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
export const richClauseHtml = (text: string) => text.startsWith(RICH_CLAUSE_PREFIX) ? safeRichHtml(text.slice(RICH_CLAUSE_PREFIX.length)) : escapeHtml(text).replace(/\n/g, '<br>');
export const storeRichClause = (html: string) => `${RICH_CLAUSE_PREFIX}${safeRichHtml(html)}`;

export function InlineRichTextEditor({ title, value, onChange }: { title: string; value: string; onChange: (text: string) => void }) {
  const editorRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const editor = editorRef.current;
    if (!editor) return;
    editor.innerHTML = richClauseHtml(value);
    editor.focus();
    const range = document.createRange();
    range.selectNodeContents(editor);
    range.collapse(false);
    const selection = window.getSelection();
    selection?.removeAllRanges();
    selection?.addRange(range);
  // Load once so editing does not move the caret on each keystroke.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const format = (command: string) => {
    editorRef.current?.focus();
    document.execCommand(command, false);
    if (editorRef.current) onChange(storeRichClause(editorRef.current.innerHTML));
  };
  return <div className="clause-editor-enter overflow-hidden rounded-md border border-primary/40 bg-background shadow-sm ring-2 ring-primary/15">
    <div className="flex flex-wrap items-center gap-1 border-b bg-muted/30 px-2 py-1.5" aria-label="Text formatting">
      <Button type="button" size="icon-sm" variant="ghost" aria-label="Bold" title="Bold" onMouseDown={event => event.preventDefault()} onClick={() => format('bold')}><Bold /></Button>
      <Button type="button" size="icon-sm" variant="ghost" aria-label="Italic" title="Italic" onMouseDown={event => event.preventDefault()} onClick={() => format('italic')}><Italic /></Button>
      <Button type="button" size="icon-sm" variant="ghost" aria-label="Underline" title="Underline" onMouseDown={event => event.preventDefault()} onClick={() => format('underline')}><Underline /></Button>
      <span className="mx-1 h-5 w-px bg-border" aria-hidden="true" />
      <Button type="button" size="icon-sm" variant="ghost" aria-label="Bulleted list" title="Bulleted list" onMouseDown={event => event.preventDefault()} onClick={() => format('insertUnorderedList')}><List /></Button>
      <Button type="button" size="icon-sm" variant="ghost" aria-label="Numbered list" title="Numbered list" onMouseDown={event => event.preventDefault()} onClick={() => format('insertOrderedList')}><ListOrdered /></Button>
      <span className="ml-auto text-xs text-muted-foreground">Formatting is tracked in your proposal</span>
    </div>
    <div ref={editorRef} contentEditable role="textbox" aria-label={`Edit ${title}`} aria-multiline="true" suppressContentEditableWarning onInput={event => onChange(storeRichClause(event.currentTarget.innerHTML))} className="min-h-40 px-4 py-3 font-serif text-sm leading-7 outline-none empty:before:text-muted-foreground empty:before:content-['Write_this_clause…']" />
  </div>;
}
