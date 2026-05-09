export const definition = {
  type: 'function',
  name: 'mousedown',
  description: '在当前鼠标位置按下鼠标按钮',
  strict: true,
  parameters: {
    type: 'object',
    properties: {
      // isRight: { type: 'boolean' },
    },
    required: [],
    additionalProperties: false,
  },
};

export async function execute(page, args) {
  const button = args.isRight ? 'right' : 'left';
  await page.mouse.down({ button });
  return { ok: true, isRight: Boolean(args.isRight), button };
}
