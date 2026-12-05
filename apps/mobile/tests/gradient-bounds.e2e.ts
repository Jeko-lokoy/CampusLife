import {test,expect} from '@playwright/test';
for(const mode of ['light','dark']as const)test(`gradient backgrounds cover padded containers and resize: ${mode}`,async({page})=>{
  await page.emulateMedia({colorScheme:mode});await page.goto('/');await expect(page.getByTestId('mobile-ui-ready')).toBeVisible();
  for(const width of [390,320,768]){
    await page.setViewportSize({width,height:844});
    await expect.poll(()=>page.locator('svg').filter({has:page.locator('linearGradient')}).evaluateAll(nodes=>nodes.length>=2&&nodes.every(node=>{
      const svg=node.getBoundingClientRect(),parent=node.parentElement!.getBoundingClientRect();
      // Numeric border-box dimensions prevent native SVG percentages shrinking to the padded content box.
      return Number(node.getAttribute('width'))>0&&Number(node.getAttribute('height'))>0&&Math.abs(svg.width-parent.width)<2&&Math.abs(svg.height-parent.height)<2;
    }))).toBe(true);
  }
});
