import mediumZoom from 'medium-zoom';
import { useRoute } from 'vitepress';
import DefaultTheme from 'vitepress/theme';
import { nextTick, onMounted, watch } from 'vue';
import './custom.css';

// 본문의 그림을 클릭하면 확대하는 기능
// 페이지를 옮기면 그림이 바뀌므로 새 페이지의 그림에 다시 연결함.
function useImageZoom() {
  const route = useRoute();
  let zoom;
  const attach = () => {
    zoom?.detach();
    zoom = mediumZoom('.vp-doc img', { background: '#fff', margin: 24 });
  };

  onMounted(attach);
  watch(() => route.path, () => nextTick(attach));
}

// 기본 테마에 그림 확대를 더한 사이트 테마
export default {
  extends: DefaultTheme,
  setup() {
    useImageZoom();
  },
};
