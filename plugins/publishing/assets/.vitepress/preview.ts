// 빌드한 사이트를 보여 주는 서버를 실행하는 명령
// vitepress preview는 포트를 지정하지 않으면 4173을 사용하므로, dev와 같은 방법으로 포트를 정하여 VitePress의 서버를 실행함.
// 사용법: npm run preview -- [--docs <문서 폴더>] [--port <포트>]

import { serve } from 'vitepress';
import { readSiteOptions } from './engine/options.ts';
import { availablePort } from './engine/port.ts';

try {
  await serve({ port: await availablePort(readSiteOptions().port) });
} catch (error) {
  console.error(`preview: ${(error as Error).message}`);
  process.exitCode = 1;
}
