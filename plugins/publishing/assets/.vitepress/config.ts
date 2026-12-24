import { readSiteOptions } from './engine/options.ts';
import { createSiteConfig } from './engine/site.ts';

// VitePress가 읽는 진입점. 사이트의 값은 docs.config.ts에서 고침.
export default createSiteConfig(readSiteOptions());
