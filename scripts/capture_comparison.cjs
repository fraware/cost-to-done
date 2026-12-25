/* Capture the actual local UI. Inputs are restricted to the public examples. */
const {chromium}=require('playwright');
const {execFileSync}=require('node:child_process');
const fs=require('node:fs');
const path=require('node:path');
const os=require('node:os');
async function capture(){
  const temp=fs.mkdtempSync(path.join(os.tmpdir(),'compare-media-'));
  const browser=await chromium.launch({executablePath:process.env.CTD_CHROMIUM});
  try {
    const page=await browser.newPage({viewport:{width:1280,height:800}});
    await page.goto((process.env.CTD_SITE_URL||'http://127.0.0.1:8765')+'/compare.html',{waitUntil:'networkidle'});
    await page.waitForSelector('#matrix span');
    await page.evaluate(()=>document.fonts.ready);
    await page.screenshot({path:'docs/launch-media/overlap.png'});
    let frame=0;
    async function hold(){
      const file=path.join(temp,String(frame++)+'.png');
      await page.screenshot({path:file});
    }
    await hold();
    await page.locator('#origin').evaluate(el=>el.scrollIntoView());
    await hold();
    for(const i of [2,3,5]){
      await page.locator('#groups button').nth(i).click();
      await hold();
    }
    await page.selectOption('#example','demo');
    await page.locator('#origin').evaluate(el=>el.scrollIntoView());
    await hold();
    await page.locator('#groups button').nth(3).click();
    await hold();
    execFileSync('ffmpeg',['-loglevel','error','-y','-framerate','1/3','-i',temp+'/%d.png',
      '-vf','fps=24','-an','-vcodec','libx264','-pix_fmt','yuv420p','-crf','17','-movflags','+faststart',
      'docs/launch-media/compare.mp4']);
  } finally {await browser.close();fs.rmSync(temp,{recursive:true,force:true});}
}
capture().catch(error=>{console.error(error);process.exitCode=1;});
