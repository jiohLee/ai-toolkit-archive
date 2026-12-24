import { readSiteOptions } from './engine/options.ts';
import { createSiteConfig } from './engine/site.ts';

// VitePress가 읽는 진입점
export default createSiteConfig(readSiteOptions());
