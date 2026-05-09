import { connectFirstTab } from "../src/browser.js";
import { executeActionTool } from "../src/tool/index.js";

const { browser, page } = await connectFirstTab()

console.log(
  await executeActionTool(page, 'click', {x:100, y:300, count:3}),
  await executeActionTool(page, 'typeText', {
    text: 'b',
    isFill: true
  }),
)

browser.disconnect()
