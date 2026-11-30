import { Config } from '@remotion/cli/config'
import path from 'path'

// The HarmonyOS Sans package only exports index.css; alias its folder to load single weights.
Config.overrideWebpackConfig((c) => ({
  ...c,
  resolve: {
    ...c.resolve,
    alias: {
      ...(c.resolve?.alias ?? {}),
      'hos-font': path.resolve(process.cwd(), 'node_modules/harmonyos-sans-sc-webfont-splitted/dist')
    }
  }
}))

// Google's headless-shell download is slow from this network; render with the installed Edge.
Config.setBrowserExecutable('C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe')
Config.setChromeMode('chrome-for-testing')

Config.setVideoImageFormat('jpeg')
Config.setJpegQuality(96)
Config.setCodec('h264')
Config.setCrf(14)
Config.setPixelFormat('yuv420p')
Config.setAudioBitrate('320k')
Config.setConcurrency(6)
Config.setOverwriteOutput(true)
