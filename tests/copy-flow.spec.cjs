const {test,expect}=require('@playwright/test');

async function openComparison(page) {
  await page.goto('/#exchange');
  await expect(page.getByText('Browser EVM · bytecode matched',{exact:true})).toBeVisible();
  await page.getByText('View the three cards in the classic tripleS example',{exact:true}).click();
  await page.getByRole('button',{name:'Start same-edition copy comparison'}).click();
  await expect(page.getByRole('status').filter({hasText:'Copy comparison batch ready'})).toBeVisible();
}
async function seeCopies(page) {
  await page.locator('a[href*="member/triples/nakyoung?card="]:visible').first().click();
  await page.getByRole('button',{name:'View copies of this edition'}).click();
  return page.getByRole('dialog').filter({hasText:'Choose PC-006'});
}
async function confirmAs(page,name) {
  await page.locator('#personalDecision').getByRole('button',{name:'Review and confirm swap'}).click();
  await page.getByRole('dialog').getByRole('button',{name:'Confirm as '+name}).click();
}
async function lock(page) {
  await page.getByRole('button',{name:'Review shipping lock'}).click();
  await page.getByRole('button',{name:'Continue to delivery details'}).click();
  await page.getByRole('button',{name:'Lock for shipping',exact:true}).click();
  await expect(page.getByText('Claim locked for shipping.',{exact:true})).toBeVisible();
}

test('the chosen physical copy survives the catalogue, approval, settlement and packing',async({page})=>{
  await openComparison(page);
  await page.getByRole('button',{name:/My wanted card.*Choose wanted card/}).click();
  await page.getByRole('dialog').getByRole('button',{name:/PC-006/}).click();
  const list=await seeCopies(page);
  await expect(list.locator('.copy-option').first()).toContainText('PC-006');
  await expect(list.locator('.copy-option').first()).toContainText('Currently selected');
  await list.getByRole('button',{name:'Choose PC-006'}).click();
  const personal=page.locator('#personalDecision');
  await expect(personal).toContainText('Visible corner crease');
  await personal.getByRole('button',{name:'Review and confirm swap'}).click();
  const dialog=page.getByRole('dialog',{name:'Confirm your exchange'});
  await expect(dialog).toContainText('receive PC-006');
  await expect(dialog).toContainText('Edition reference photo');
  await dialog.getByRole('button',{name:'Confirm as Ari'}).click();
  await personal.getByRole('button',{name:'Review as Fran'}).click();
  await confirmAs(page,'Fran');
  await personal.getByRole('button',{name:'Settle this swap'}).click();
  await expect(page.locator('#exchangeOutcome')).toContainText('2 transfers');
  await page.getByRole('button',{name:'MY BOX',exact:true}).click();
  await page.locator('#roleBar button[data-role="0"]').click();
  await expect(page.locator('#stock')).toContainText('PC-006');
  await lock(page);
  await page.locator('#roleBar button[data-role="6"]').click();
  await page.getByLabel('Draft label recipient').selectOption({label:'Ari'});
  const scan=page.getByLabel('Simulate a physical copy scan');
  await scan.selectOption({label:'PC-002 · NaKyoung · No visible crease'});
  await page.getByRole('button',{name:'Verify recipient and copy'}).click();
  await expect(page.locator('#message')).toHaveText('Packing on hold. Scan the physical copy assigned to this claim.');
  await expect(page.locator('#inventory')).not.toHaveAttribute('aria-busy','true');
  await expect(page.getByRole('button',{name:'Record demo dispatch'})).toBeDisabled();
  await scan.selectOption({label:'PC-006 · NaKyoung · Visible corner crease'});
  await page.getByRole('button',{name:'Verify recipient and copy'}).click();
  await expect(page.locator('#stock')).toContainText('Recipient and scanned copy verified.');
  await page.getByRole('button',{name:'Record demo dispatch'}).click();
  await expect(page.locator('#stock')).toContainText('No claims are waiting');
  await page.getByText('Follow a warehouse copy',{exact:true}).click();
  await page.getByLabel('Copy history').selectOption('6');
  await expect(page.locator('#traceSteps')).toContainText('Originally allocated to Fran');
  await expect(page.locator('#traceSteps')).toContainText('Fran → Ari');
  await expect(page.locator('#traceSteps')).toContainText('Warehouse checked PC-006');
  await expect(page.locator('#traceSteps')).toContainText('recorded dispatch to Ari');
});

test('a locked selected copy stays visible and cannot be silently replaced',async({page})=>{
  await openComparison(page);
  await page.getByRole('button',{name:/My wanted card.*Choose wanted card/}).click();
  await page.getByRole('dialog').getByRole('button',{name:/PC-006/}).click();
  await page.getByRole('button',{name:'MY BOX',exact:true}).click();
  await page.locator('#roleBar button[data-role="5"]').click();
  await lock(page);
  await page.locator('#roleBar button[data-role="0"]').click();
  await page.getByRole('button',{name:'Exchange',exact:true}).click();
  const list=await seeCopies(page);
  await expect(list.locator('.copy-option').first()).toContainText('selected copy is unavailable');
  await expect(list.getByRole('button',{name:'Choose PC-006'})).toBeDisabled();
  await expect(list.getByRole('button',{name:'Choose PC-002'})).toBeEnabled();
  await list.getByRole('button',{name:'Close copy list'}).click();
  await page.getByRole('button',{name:'Exchange',exact:true}).click();
  await expect(page.getByRole('button',{name:/My wanted card.*Choose wanted card/})).toContainText('PC-006');
});

test('the finance view separates a single example, monthly receivables and intake costs',async({page})=>{
  await page.goto('/#economics');
  const result=page.locator('#unitResult');
  await page.getByRole('button',{name:'3 fees outstanding'}).click();
  await expect(result.locator('dd')).toHaveText(['$4.00','$4.50','−$0.50']);
  await page.getByRole('button',{name:'$0.01 extra per admitted copy'}).click();
  await expect(result.locator('dd')).toHaveText(['−$2.00','$0.00','−$2.00']);
  await page.getByRole('button',{name:'50 swaps · card payments'}).click();
  await page.getByText('Payment collection and refunds',{exact:true}).click();
  await page.getByLabel('Separate single-swap collection example').selectOption('2');
  await expect(page.locator('#captureExample')).toContainText('Cash collected: $3.00');
  await expect(result.locator('dd')).toHaveText(['$4.00','$0.00','$4.00']);
});

test('the matching desk aligns its panels and keeps the match controls inside on narrow screens', async ({page}) => {
  await page.goto('/#exchange');
  await expect(page.getByText('Browser EVM · bytecode matched', {exact:true})).toBeVisible();
  const overview = page.locator('#exchange > .compare-lab');
  const decision = page.locator('#exchange > .your-decision');
  for (const width of [1280, 768, 390, 320]) {
    await page.setViewportSize({width, height:900});
    const [panel, swap, map] = await Promise.all([
      overview.boundingBox(), decision.boundingBox(), overview.locator('.wish-map').boundingBox()
    ]);
    expect(Math.abs(panel.x - swap.x)).toBeLessThanOrEqual(1);
    expect(Math.abs(panel.width - swap.width)).toBeLessThanOrEqual(1);
    expect(map.width).toBeLessThanOrEqual(Math.min(740, panel.width));
    for (const button of await overview.getByRole('button', {name:/^Pairs/}).all()) {
      const box = await button.boundingBox();
      expect(box.x).toBeGreaterThanOrEqual(panel.x);
      expect(box.x + box.width).toBeLessThanOrEqual(panel.x + panel.width + 1);
    }
  }
});
