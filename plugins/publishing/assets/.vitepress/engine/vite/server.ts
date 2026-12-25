import type { Plugin } from 'vite';
import type { SiteOptions } from '../options.ts';
import { availablePort } from '../port.ts';

// 개발 서버의 포트와 호스트를 정하는 플러그인
// VitePress가 명령의 --port와 --host를 Vite에 그대로 넘기므로, Vite가 설정을 모두 합친 뒤에 포트와 호스트를 정함.
export function serverPlugin({ port, hosts }: Pick<SiteOptions, 'port' | 'hosts'>): Plugin {
  return {
    name: 'docs-server',
    async configResolved({ command, server }) {
      server.strictPort = port !== undefined;
      server.host = hosts ? true : 'localhost'; // --host가 없으면 서버를 실행한 PC에서만 접속할 수 있음.
      server.allowedHosts = ['localhost', ...(hosts ?? [])];

      if (command === 'serve') server.port = await availablePort(port);
    },
  };
}
