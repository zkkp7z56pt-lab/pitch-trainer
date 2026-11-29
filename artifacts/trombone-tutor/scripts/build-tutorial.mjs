import {spawnSync} from 'node:child_process';
import {cpSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import path from 'node:path';

// Build the tutorial into the same static deployment as the app.
// Neither Cloudflare nor visitors need access to the Replit preview server.
const appDir=fileURLToPath(new URL('..',import.meta.url));
const tutorialDir=path.resolve(appDir,'../pitch-trainer-walkthrough');
const basePath=process.env.BASE_PATH??'/';
const result=spawnSync('pnpm',['run','build'],{
  cwd:tutorialDir,
  stdio:'inherit',
  env:{...process.env,PORT:'23120',BASE_PATH:`${basePath.replace(/\/?$/,'/')}tutorial-film/`},
});
if(result.error)throw result.error;
if(result.status!==0)process.exit(result.status??1);
cpSync(path.join(tutorialDir,'dist/public'),path.join(appDir,'dist/public/tutorial-film'),{recursive:true});
