const ffmpegPath = require('ffmpeg-static');
const ffprobePath = require('ffprobe-static').path;
const ffmpeg = require('fluent-ffmpeg');
const fs = require('fs');
const path = require('path');

ffmpeg.setFfmpegPath(ffmpegPath);
ffmpeg.setFfprobePath(ffprobePath);

const INPUT = path.join(__dirname, 'video', 'audi-ensamblaje.mp4');
const OUTPUT_DIR = path.join(__dirname, 'frames');

fs.mkdirSync(OUTPUT_DIR, { recursive: true });

console.log('Analizando video...');

ffmpeg.ffprobe(INPUT, (err, metadata) => {
  if (err) {
    console.error('Error al analizar video:', err.message);
    process.exit(1);
  }

  const stream = metadata.streams.find(s => s.codec_type === 'video');
  const duration = metadata.format.duration;
  const width = stream.width;
  const height = stream.height;

  console.log(`Resolución: ${width}x${height}`);
  console.log(`Duración: ${duration.toFixed(2)}s`);

  let fps;
  if (duration <= 20) {
    fps = 12;
  } else if (duration <= 30) {
    fps = 10;
  } else {
    fps = 8;
  }

  const estimatedFrames = Math.round(duration * fps);
  console.log(`FPS de extracción: ${fps} → ~${estimatedFrames} frames`);
  console.log('Extrayendo frames...\n');

  ffmpeg(INPUT)
    .videoFilter(`fps=${fps},scale=1280:-1`)
    .output(path.join(OUTPUT_DIR, 'frame_%04d.jpg'))
    .outputOptions(['-q:v 2'])
    .on('progress', (progress) => {
      const pct = (progress.percent || 0).toFixed(1);
      process.stdout.write(`\rProgreso: ${pct}%   `);
    })
    .on('end', () => {
      const files = fs.readdirSync(OUTPUT_DIR).filter(f => f.endsWith('.jpg'));
      const count = files.length;
      console.log(`\n\nExtracción completa.`);
      console.log(`Frames generados: ${count}`);
      console.log(`\n>>> Actualiza en js/app.js:`);
      console.log(`    const FRAME_COUNT = ${count};`);
    })
    .on('error', (err) => {
      console.error('\nError durante extracción:', err.message);
      process.exit(1);
    })
    .run();
});
