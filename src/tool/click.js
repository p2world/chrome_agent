const definition = {
  type: 'function',
  name: 'click',
  description: '按截图坐标点击当前页面。',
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

async function execute(page, args) {
  await page.mouse.click(args.x, args.y);
  return { ok: true, clicked: { x: args.x, y: args.y } };
}

module.exports = { definition, execute };
