import mediumZoom from 'medium-zoom';
import { useRoute } from 'vitepress';
import DefaultTheme from 'vitepress/theme';
import { nextTick, onMounted, watch } from 'vue';
import './custom.css';

export default {
  extends: DefaultTheme,
  setup() {
    const route = useRoute();
    let zoom;
    const attach = () => {
      zoom?.detach();
      zoom = mediumZoom('.vp-doc img', { background: '#fff', margin: 24 });
    };
    onMounted(attach);
    watch(() => route.path, () => nextTick(attach));
  },
};
