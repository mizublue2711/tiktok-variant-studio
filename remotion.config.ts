import { Config } from '@remotion/cli/config';

Config.setChromiumOpenGlRenderer('angle');
Config.setPixelFormat('yuv420p');
Config.setCodec('h264');
Config.setConcurrency(4);
Config.setPublicDir('./public');
Config.setVideoImageFormat('jpeg');
Config.setOverwriteOutput(true);
