export const definition = {
  type: 'function',
  name: 'mouseup',
  description: '释放鼠标按钮',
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
  await page.mouse.up({ button });
  return { ok: true, isRight: Boolean(args.isRight), button };
}
