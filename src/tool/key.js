const definition = {
  type: 'function',
  name: 'press',
  description: '按下一个键，例如 Enter、Tab、Escape、ArrowDown。',
  strict: true,
  parameters: {
    type: 'object',
    properties: {
      key: { type: 'string' },
    },
    required: ['key'],
    additionalProperties: false,
  },
};

async function execute(page, args) {
  await page.keyboard.press(args.key);
  return { ok: true, key: args.key };
}

module.exports = { definition, execute };
