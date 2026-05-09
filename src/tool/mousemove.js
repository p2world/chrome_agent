export const definition = {
  type: 'function',
  name: 'mousemove',
  description: '按截图坐标移动鼠标到当前页面的指定位置。',
  strict: true,
  parameters: {
    type: 'object',
    properties: {
      x: { type: 'number' },
      y: { type: 'number' },
    },
    required: ['x', 'y'],
    additionalProperties: false,
  },
};

export async function execute(page, args) {
  await page.mouse.move(args.x, args.y);
  return { ok: true, moved: { x: args.x, y: args.y } };
}
