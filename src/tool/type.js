const definition = {
  type: 'function',
  name: 'typeText',
  description: '向当前焦点输入文本。ifClear=true 时先全选并清空。',
  strict: true,
  parameters: {
    type: 'object',
    properties: {
      text: { type: 'string' },
      ifClear: { type: 'boolean' },
    },
    required: ['text', 'ifClear'],
    additionalProperties: false,
  },
};

async function execute(page, args) {
  if (args.ifClear) {
    const modifier = process.platform === 'darwin' ? 'Meta' : 'Control';
    await page.keyboard.down(modifier);
    await page.keyboard.press('A');
    await page.keyboard.up(modifier);
    await page.keyboard.press('Backspace');
  }
  await page.keyboard.type(args.text);
  return { ok: true, typedLength: args.text.length, cleared: args.ifClear };
}

module.exports = { definition, execute };
