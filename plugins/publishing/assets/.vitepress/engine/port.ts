import net from 'node:net';

const DEFAULT_PORT = 8100;

// dev와 preview의 서버가 사용할 포트
// 포트를 지정하지 않으면 8100부터 비어 있는 첫 포트를 찾고, 지정한 포트가 사용 중이면 다른 포트로 바꾸지 않고 오류를 냄.
// 다른 프로그램이 같은 포트를 다른 주소로 사용하면 Vite는 포트가 비어 있다고 판단하므로, 포트에 직접 연결하여 확인함.
export async function availablePort(given?: number): Promise<number> {
  let port = given ?? DEFAULT_PORT;
  while (await isUsed(port)) {
    if (given !== undefined) throw new Error(`Port ${port} is already in use`);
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
