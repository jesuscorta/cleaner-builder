type ShortcodeToken = {
  name: string;
  type: 'open' | 'close' | 'self';
  start: number;
  end: number;
};

type StackFrame = {
  name: string;
  content: string[];
};

const isLikelyShortcodeName = (value: string) => /^[A-Za-z0-9_-]+$/.test(value);

const parseShortcodeAt = (input: string, index: number): ShortcodeToken | null => {
  if (input[index] !== '[') return null;

  const closingBracket = input.indexOf(']', index + 1);
  if (closingBracket === -1) return null;

  const body = input.slice(index + 1, closingBracket).trim();
  if (!body) return null;

  const isClosing = body.startsWith('/');
  const isSelfClosing = !isClosing && body.endsWith('/');

  const nameMatch = body.match(/^\/?([A-Za-z0-9_-]+)/);
  if (!nameMatch) return null;

  const name = nameMatch[1];
  if (!isLikelyShortcodeName(name)) return null;

  return {
    name,
    type: isClosing ? 'close' : isSelfClosing ? 'self' : 'open',
    start: index,
    end: closingBracket + 1,
  };
};

const appendToBuffer = (stack: StackFrame[], output: string[], text: string) => {
  if (!text) return;
  const target = stack.length ? stack[stack.length - 1].content : output;
  target.push(text);
};

export const cleanShortcodes = (raw: string): string => {
  const input = raw.replace(/\r\n/g, '\n');
  const output: string[] = [];
  const stack: StackFrame[] = [];

  let cursor = 0;
  let index = 0;

  while (index < input.length) {
    if (input[index] === '[') {
      const token = parseShortcodeAt(input, index);
      if (token) {
        appendToBuffer(stack, output, input.slice(cursor, token.start));

        const lowerName = token.name.toLowerCase();

        if (token.type === 'open') {
          stack.push({ name: lowerName, content: [] });
        } else if (token.type === 'close') {
          const matchIndex = stack.map((frame) => frame.name).lastIndexOf(lowerName);
          if (matchIndex !== -1) {
            const closedFrames = stack.splice(matchIndex);
            const matchedFrame = closedFrames.shift()!;
            const nestedContent = closedFrames.map((frame) => frame.content.join('')).join('');
            matchedFrame.content.push(nestedContent);
            appendToBuffer(stack, output, matchedFrame.content.join(''));
          } else {
            appendToBuffer(stack, output, input.slice(token.start, token.end));
          }
        }

        cursor = token.end;
        index = token.end;
        continue;
      }
    }

    index += 1;
  }

  appendToBuffer(stack, output, input.slice(cursor));

  while (stack.length) {
    const frame = stack.pop()!;
    appendToBuffer(stack, output, frame.content.join(''));
  }

  let cleaned = output.join('');

  cleaned = cleaned.replace(/\[\s*\]/g, '');
  cleaned = cleaned.replace(/<p>(\s|&nbsp;)*<\/p>/gi, '');
  cleaned = cleaned.replace(/\n{3,}/g, '\n\n');
  cleaned = cleaned.trim();

  return cleaned;
};
