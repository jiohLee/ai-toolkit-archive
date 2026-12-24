import net from 'node:net';
import type { Plugin } from 'vite';
import type { SiteOptions } from '../options.ts';

const DEFAULT_PORT = 8100;

// 개발 서버의 포트와 호스트를 정하는 플러그인
// 포트를 지정하지 않으면 8100부터 비어 있는 포트를 찾고, 지정한 포트는 사용 중이어도 바꾸지 않음.
// VitePress가 명령의 --port와 --host를 Vite에 그대로 넘기므로, Vite가 설정을 모두 합친 뒤에 포트와 호스트를 정함.
export function serverPlugin({ port, hosts }: Pick<SiteOptions, 'port' | 'hosts'>): Plugin {
  return {
    name: 'docs-server',
    async configResolved({ command, server }) {
      server.port = port ?? DEFAULT_PORT;
      server.strictPort = port !== undefined;
      server.host = hosts ? true : 'localhost'; // --host가 없으면 서버를 실행한 PC에서만 접속할 수 있음.
      server.allowedHosts = ['localhost', ...(hosts ?? [])];

      if (command === 'serve') server.port = await availablePort(server.port, server.strictPort);
    },
  };
}

// 비어 있는 첫 포트
// 다른 프로그램이 같은 포트를 다른 주소로 사용하면 Vite는 포트가 비어 있다고 판단하므로, 포트에 직접 연결하여 확인함.
async function availablePort(start: number, strict: boolean): Promise<number> {
  let port = start;
  while (await isUsed(port)) {
    if (strict) throw new Error(`Port ${port} is already in use`);
    port++;
  }
  return port;
}

function isUsed(port: number): Promise<boolean> {
  return new Promise((resolve) => {
    const socket = net.connect(port, 'localhost');
    socket.once('connect', () => {
      socket.destroy();
      resolve(true);
    });
    socket.once('error', () => resolve(false));
  });
}
