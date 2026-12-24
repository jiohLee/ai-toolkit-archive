import mediumZoom, { type Zoom } from 'medium-zoom';
import { onContentUpdated } from 'vitepress';
import DefaultTheme from 'vitepress/theme';
import { onMounted } from 'vue';
import 'katex/dist/katex.min.css';
import './custom.css';

// 본문의 그림을 클릭하면 확대하는 기능
// 페이지를 옮기거나 개발 서버가 고친 문서를 다시 표시하면 그림 요소가 새로 만들어지므로, 본문이 바뀔 때마다 다시 연결함.
function useImageZoom() {
  let zoom: Zoom | undefined;
  const attach = () => {
    zoom?.detach();
    zoom = mediumZoom('.vp-doc img', { background: '#fff', margin: 24 });
  };

  onMounted(attach);
  onContentUpdated(attach);
}

// 기본 테마에 그림 확대를 더한 사이트 테마
export default {
  extends: DefaultTheme,
  setup() {
    useImageZoom();
  },
};
