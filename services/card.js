const { createCanvas, GlobalFonts } = require('@napi-rs/canvas');
GlobalFonts.registerFromPath(
  require.resolve('@fontsource/nunito/files/nunito-latin-800-normal.woff2'),
  'Chaya',
);
function renderCard(m, user, server) {
  const canvas = createCanvas(1000, 400),
    ctx = canvas.getContext('2d');
  ctx.fillStyle = m.background;
  ctx.fillRect(0, 0, 1000, 400);
  ctx.fillStyle = m.accent;
  ctx.strokeStyle = m.accent;
  if (m.pattern === 'waves') {
    for (let i = 0; i < 5; i++) {
      ctx.globalAlpha = 0.16 + i * 0.09;
      ctx.beginPath();
      ctx.moveTo(0, 370 + i * 14);
      ctx.bezierCurveTo(490, 210 + i * 45, 610, 540, 1000, 100 + i * 50);
      ctx.lineTo(1000, 400);
      ctx.lineTo(0, 400);
      ctx.fill();
    }
  } else if (m.pattern === 'orbit') {
    for (let i = 1; i < 9; i++) {
      ctx.lineWidth = 3;
      ctx.globalAlpha = i * 0.09;
      ctx.beginPath();
      ctx.arc(905, 80, 44 * i, 0, 2 * Math.PI);
      ctx.stroke();
    }
  }
  ctx.globalAlpha = 1;
  ctx.beginPath();
  ctx.arc(869, 100, 44, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillRect(60, 54, 60, 8);
  const [r, g, b] = m.background
    .slice(1)
    .match(/../g)
    .map((x) => parseInt(x, 16) / 255)
    .map((x) => (x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4));
  ctx.fillStyle = 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.179 ? '#101719' : '#ffffff';
  function line(value, y, size, width) {
    ctx.font = size + 'px Chaya';
    ctx.fillText(
      String(value)
        .replace(/[\r\n]/g, ' ')
        .slice(0, 64),
      60,
      y,
      width,
    );
  }
  line(m.headline, 132, 42, 700);
  line(user, 227, 78, 770);
  line(server, 293, 30, 660);
  return canvas.toBuffer('image/png');
}
module.exports = { renderCard };
