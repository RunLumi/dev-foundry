import {test,expect} from '@playwright/test';
for(const width of [320,768,1440])test('subnet page finds an overlap and places new subnets at '+width+' px',async({page})=>{
 const errors=[],requests=[];page.on('pageerror',e=>errors.push(e.message));page.on('request',r=>requests.push(r.url()+(r.postData()||'')));
 await page.setViewportSize({width,height:844});await page.goto('/dev-tools/cidr-calculator/?scenario=vpc-free-space');
 await expect(page.getByLabel('Rules for subnets')).toHaveValue('aws');
 await page.getByRole('button',{name:'Calculate'}).click();
 const output=page.locator('#output');
 await expect(output.locator('.result-meaning')).toHaveText('1 overlap among 5 ranges. Both new subnets fit. 46.87% of 10.0.0.0/20 is still free.');
 await expect(output.locator('.cidr-map rect')).toHaveCount(5);await expect(output.locator('.cidr-key')).toHaveText(['In use','Used twice','New','Free']);
 await expect(output.locator('table').first()).toContainText('10.0.2.0/23');await expect(output.getByRole('heading',{name:'map'})).toHaveCount(0);
 expect(await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth)).toBeLessThanOrEqual(0);
 await page.getByRole('textbox',{name:'Ranges already in use'}).fill('10.0.0.0/20 private-marker-5521 <img src=x onerror=alert(1)>');await page.keyboard.press('ControlOrMeta+Enter');
 await expect(output).toContainText('takes up the whole network');await expect(output).toContainText('private-marker-5521');await expect(output.locator('img')).toHaveCount(0);
 expect(requests.some(r=>r.includes('private-marker')||r.includes('10.0.0.0'))).toBe(false);expect(errors).toEqual([]);
});
test('subnet page answers a single network, compares lists alone and copies a list',async({page,context})=>{
 await context.grantPermissions(['clipboard-read','clipboard-write']);await page.goto('/dev-tools/cidr-calculator/');
 const network=page.locator('#field-cidr'),used=page.locator('#field-used'),output=page.locator('#output'),run=page.getByRole('button',{name:'Calculate'});
 await network.fill('2001:db8::/48');await run.click();await expect(output).toContainText('2001:db8:0:ffff:ffff:ffff:ffff:ffff');
 await network.fill('10.0.0.5-10.0.0.9');await run.click();await expect(output.locator('table').first()).toContainText('10.0.0.6/31');
 await page.getByRole('button',{name:'Copy list: The range as CIDR blocks'}).click();await expect(page.locator('#status')).toHaveText('List copied.');
 expect(await page.evaluate(()=>navigator.clipboard.readText())).toBe('10.0.0.5/32, 10.0.0.6/31, 10.0.0.8/31');
 await network.fill('');await used.fill('10.0.0.0/16 office\n10.0.8.0/21 cloud');await run.click();await expect(output).toContainText('1 overlap among 2 ranges.');
 await used.fill('');await run.click();await expect(page.locator('#status')).toContainText('Error: Enter a network');
 await page.getByRole('button',{name:'Reset example'}).click();await run.click();await expect(output).toContainText('192.168.10.1 to 192.168.10.254');
});
test('subnet sizes are readable without JavaScript',async({browser})=>{const ctx=await browser.newContext({javaScriptEnabled:false});const page=await ctx.newPage();await page.goto('/dev-tools/cidr-calculator/');await expect(page.locator('.cidr-sizes tbody tr')).toHaveCount(13);await expect(page.locator('.cidr-sizes tr',{hasText:'/28'})).toContainText('11');await ctx.close()});
