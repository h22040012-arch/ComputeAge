(() => {
  'use strict';

  const tasks = [
    { name: '同心圆', target: 96, width: 8, seed: 703 },
    { name: '异或分区', target: 94, width: 8, seed: 316 },
    { name: '双螺旋', target: 92, width: 16, seed: 607 }
  ];
  const trainCount = 200, valCount = 100, batchSize = 20, limit = 300;
  const mint = '#70efbe', amber = '#ffbc70';
  const experiments = [];
  let selected = 0;

  // Independent seeded streams make resets reproducible and keep the test set
  // disjoint from the samples used for updates.
  function randomStream(seed) {
    return () => {
      seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
      return seed / 4294967296;
    };
  }

  function samples(id, count, seed, noise) {
    const rand = randomStream(seed);
    const jitter = () => (rand() + rand() + rand() + rand() - 2) * noise;
    return Array.from({length: count}, (_, i) => {
      const label = i % 2;
      let x, y;
      if (id === 1) {
        x = (rand() * .84 + .052) * (rand() > .5 ? 1 : -1);
        y = (rand() * .84 + .052) * (x > 0 ? 1 : -1) * (label ? -1 : 1);
      } else {
        const t = rand();
        const r = id === 0 ? (label ? .65 : .12) + rand() * .25 : .12 + t * .78;
        const angle = id === 0 ? t * 2 * Math.PI : t * 5.55 + label * Math.PI;
        x = r * Math.cos(angle);
        y = r * Math.sin(angle);
      }
      return { x: x + jitter(), y: y + jitter(), label };
    });
  }

  function experiment(id) {
    const task = tasks[id];
    const model = {
      task, id, width: task.width, rate: .003, noise: .04,
      pointer: [.4, -.28], earned: false
    };
    function reset() {
      const n = model.width;
      const train = samples(id, trainCount, task.seed, model.noise);
      const val = samples(id, valCount, task.seed + 327, model.noise);
      const rng = randomStream(task.seed + 91);
      const init = randomStream(task.seed + 10);
      // Two tanh hidden layers. Each set of weights is followed by its bias.
      const mid = 3 * n, out = mid + (n + 1) * n, size = out + n + 1;
      const zero = () => new Float64Array(size);
      const w = zero(), grad = zero(), m = zero(), v = zero();
      const a = new Float64Array(n), b = new Float64Array(n);
      const da = new Float64Array(n);
      let step = 0;
      function initWeights(offset, inputs, outputs) {
        const bound = Math.sqrt(6 / (inputs + outputs));
        for (let j = 0; j < outputs; j++) {
          for (let i = 0; i < inputs; i++) w[offset++] = (init() * 2 - 1) * bound;
          offset++;
        }
      }
      initWeights(0, 2, n);
      initWeights(mid, n, n);
      initWeights(out, n, 1);
      function predict(x, y) {
        x *= 2;
        y *= 2;
        let logit = w[out + n];
        for (let i = 0, k = 0; i < n; i++, k += 3) {
          a[i] = Math.tanh(w[k] * x + w[k+1] * y + w[k+2]);
        }
        for (let j = 0, k = mid; j < n; j++) {
          let z = w[k + n];
          for (let i = 0; i < n; i++) z += w[k++] * a[i];
          k++;
          b[j] = Math.tanh(z);
          logit += w[out + j] * b[j];
        }
        return 1 / (1 + Math.exp(-logit));
      }
      function backward({x, y, label}) {
        const delta = predict(x, y) - label;
        grad[out + n] += delta;
        da.fill(0);
        for (let j = 0, k = mid; j < n; j++) {
          grad[out + j] += delta * b[j];
          const d = delta * w[out + j] * (1 - b[j] * b[j]);
          for (let i = 0; i < n; i++) {
            da[i] += d * w[k];
            grad[k++] += d * a[i];
          }
          grad[k++] += d;
        }
        for (let i = 0, k = 0; i < n; i++, k += 3) {
          const d = da[i] * (1 - a[i] * a[i]);
          grad[k] += d * 2 * x;
          grad[k+1] += d * 2 * y;
          grad[k+2] += d;
        }
      }
      function evaluate() {
        let loss = 0, correct = 0;
        for (const point of train) {
          const p = predict(point.x, point.y);
          loss -= Math.log(Math.max(1e-15, point.label ? p : 1 - p));
        }
        for (const point of val) {
          if (Number(predict(point.x, point.y) >= .5) === point.label) correct++;
        }
        model.loss = loss / trainCount;
        model.accuracy = Math.round(correct * 100 / valCount);
        model.history.push([model.loss, model.accuracy / 100]);
        if (model.epoch && model.accuracy >= task.target) model.earned = true;
      }
      function advance() {
        if (model.epoch >= limit) return;
        for (let i = trainCount - 1; i > 0; i--) {
          const j = Math.floor(rng() * (i + 1));
          [train[i], train[j]] = [train[j], train[i]];
        }
        for (let start = 0; start < trainCount; start += batchSize) {
          grad.fill(0);
          for (let i = 0; i < batchSize; i++) backward(train[start + i]);
          step++;
          const mCorrection = 1 / (1 - .9 ** step);
          const vCorrection = 1 / (1 - .999 ** step);
          for (let i = 0; i < size; i++) {
            const g = grad[i] / batchSize;
            m[i] = .9 * m[i] + .1 * g;
            v[i] = .999 * v[i] + .001 * g * g;
            w[i] -= model.rate * (m[i] * mCorrection) / (Math.sqrt(v[i] * vCorrection) + 1e-8);
          }
        }
        model.epoch++;
        evaluate();
      }
      Object.assign(model, {train, predict, advance, size, history: [], epoch: 0});
      evaluate();
    }
    model.reset = reset;
    reset();
    return model;
  }
  function fit(canvas) {
    const scale = Math.min(2, window.devicePixelRatio || 1);
    const w = canvas.clientWidth, h = canvas.clientHeight;
    canvas.width = Math.round(w * scale);
    canvas.height = Math.round(h * scale);
    const ctx = canvas.getContext('2d');
    ctx.scale(scale, scale);
    return {ctx, w, h};
  }

  function field(canvas, model, buffer) {
    const {ctx, w, h} = fit(canvas);
    const scale = Math.min(w, h) / (model.noise > .1 ? 2.44 : 2.08);
    if (!scale) return;
    const nx = 100, ny = Math.max(48, Math.round(nx * h / w));
    buffer.width = nx + 1;
    buffer.height = ny + 1;
    const pixels = buffer.getContext('2d');
    const img = pixels.createImageData(nx+1, ny+1);
    const s = new Float32Array((nx+1)*(ny+1));
    const dx = w / nx, dy = h / ny;
    for (let y = 0, k = 0; y <= ny; y++) {
      for (let x = 0; x <= nx; x++, k++) {
        const p = model.predict((x * dx - w/2) / scale, (h/2 - y * dy) / scale);
        const t = Math.sqrt(Math.abs(2 * p - 1));
        s[k] = p - .5;
        img.data[k*4] = 17 + (p < .5 ? 6 : 83) * t;
        img.data[k*4+1] = 26 + (p < .5 ? 69 : 40) * t;
        img.data[k*4+2] = 32 + (p < .5 ? 51 : 2) * t;
        img.data[k*4+3] = 255;
      }
    }
    pixels.putImageData(img, 0, 0);
    ctx.drawImage(buffer, -dx/2, -dy/2, w + dx, h + dy);
    ctx.lineWidth = 1;
    const unit = scale / 4;
    for (let i = -Math.ceil(Math.max(w,h)/unit/2); i * unit <= Math.max(w,h)/2; i++) {
      ctx.strokeStyle = i ? '#e1ffff16' : '#e1ffff40';
      ctx.beginPath();
      ctx.moveTo(w/2 + i*unit, 0);
      ctx.lineTo(w/2 + i*unit, h);
      ctx.moveTo(0, h/2 + i*unit);
      ctx.lineTo(w, h/2 + i*unit);
      ctx.stroke();
    }
    // Interpolate p=0.5 between adjacent network evaluations.
    ctx.strokeStyle = '#e4f5f2d0';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    for (let y = 0; y < ny; y++) {
      for (let x = 0; x < nx; x++) {
        const i = y * (nx+1) + x, j = i + nx + 1;
        const a = s[i], b = s[i+1], c = s[j+1], d = s[j];
        let begun = false;
        const add = (u,v) => {
          if (begun) ctx.lineTo((x+u)*dx,(y+v)*dy);
          else ctx.moveTo((x+u)*dx,(y+v)*dy);
          begun = !begun;
        };
        if ((a<0)!==(b<0)) add(a/(a-b),0);
        if ((b<0)!==(c<0)) add(1,b/(b-c));
        if ((d<0)!==(c<0)) add(d/(d-c),1);
        if ((a<0)!==(d<0)) add(0,a/(a-d));
      }
    }
    ctx.stroke();
    ctx.strokeStyle = '#0a191ce0';
    ctx.lineWidth = 1.2;
    for (const p of model.train) {
      ctx.fillStyle = p.label ? amber : mint;
      ctx.beginPath();
      ctx.arc(w/2 + p.x*scale, h/2 - p.y*scale, Math.min(4, scale*.029), 0, 2*Math.PI);
      ctx.fill();
      ctx.stroke();
    }
    return {scale, w, h};
  }

  function chart(canvas, model) {
    const {ctx, w, h} = fit(canvas);
    const xMax = Math.max(40, Math.ceil(model.epoch / 20) * 20);
    const yMax = Math.max(1, ...model.history.map(pair => pair[0]));
    const X = i => 12 + (w-24) * i / xMax;
    const Y = p => 6 + (h-27) * (1-p);
    ctx.font = '11px Consolas, monospace';
    ctx.fillStyle = '#99adb4';
    ctx.textAlign = 'center';
    ctx.lineWidth = 1;
    ctx.strokeStyle = '#a3bfc427';
    ctx.beginPath();
    for (let i = 0; i <= 4; i++) {
      const x = X(xMax*i/4), y = Y(i/4);
      ctx.moveTo(x,Y(1));
      ctx.lineTo(x,Y(0));
      ctx.moveTo(X(0),y);
      ctx.lineTo(X(xMax),y);
      ctx.fillText(String(xMax*i/4), x, h-5);
    }
    ctx.stroke();
    [amber, mint].forEach((color, series) => {
      ctx.strokeStyle = ctx.fillStyle = color;
      ctx.lineWidth = 1.8;
      ctx.lineJoin = 'round';
      ctx.beginPath();
      let x, y;
      model.history.forEach((pair, i) => {
        x = X(i);
        y = Y(pair[series] / (series ? 1 : yMax));
        ctx.lineTo(x,y);
      });
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(x,y,3,0,Math.PI*2);
      ctx.fill();
    });
  }

  function preview(id) {
    let dots = '';
    for (const p of samples(id, 70, tasks[id].seed, 0)) {
      dots += '<circle cx="' + (18+17*p.x).toFixed(1) + '" cy="' + (18-17*p.y).toFixed(1)
            + '" r="1.16" fill="' + (p.label ? amber : mint) + '"/>';
    }
    return '<svg viewBox="0 0 36 36" aria-hidden="true">' + dots + '</svg>';
  }
  const icons = {
    play: '<path fill="currentColor" stroke="none" d="M4 2L15 8 4 14Z"/>',
    pause: '<path fill="currentColor" stroke="none" d="M3 2H7V14H3ZM9 2H13V14H9Z"/>',
    reset: '<path d="M2 2v5h5M2.5 7a5.7 5.7 0 1 1 1 4"/>',
    step: '<path d="M3 3l7 5-7 5ZM13 2v12"/>'
  };
  const icon = name => '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true">' + icons[name] + '</svg>';
  const choices = [
    ['学习率', 'rate', [.001, .003, .01, .03]],
    ['每层宽度', 'width', [4, 8, 12, 16]],
    ['样本噪声', 'noise', [0, .04, .1, .18]]
  ];

  globalThis.mountLab = host => {
    const panel = document.createElement('div');
    panel.className = 'lab-panel';
    panel.innerHTML = `
      <div class="lab-tasks" role="group" aria-label="选择实验">
        ${tasks.map((t, i) => `<button type="button" data-task="${i}">${preview(i)}
          <span>${t.name}</span><small>目标 ≥ ${t.target}%</small></button>`).join('')}
      </div>
      <div class="lab-layout">
        <div class="lab-map">
          <div class="lab-line">
            <strong>决策边界</strong>
            <span class="lab-legend"><i></i>A 类<i></i>B 类</span>
          </div>
          <div class="lab-stage">
            <canvas class="lab-field" tabindex="0" aria-label="点击分类图或使用方向键移动预测点"></canvas>
            <div class="lab-cursor"></div>
          </div>
          <div class="lab-probe"><span>点击图中任意位置预测</span><b></b></div>
          <div class="lab-caption">圆点是训练样本，底色是模型的预测。白线两侧的预测类别不同。</div>
        </div>
        <div class="lab-console">
          <div class="lab-stats">
            <div><span>训练轮次</span><b data-out="epoch"></b><small> / 300</small></div>
            <div><span>训练损失</span><b data-out="loss"></b></div>
            <div><span>验证准确率</span><b data-out="accuracy"></b></div>
          </div>
          <canvas class="lab-chart" role="img" aria-label="训练损失与验证准确率随训练轮次变化"></canvas>
          <div class="lab-status"><strong data-out="status" role="status"></strong><span data-out="model"></span></div>
          <div class="lab-options">
            ${choices.map(([label,key,values]) => `
              <div role="group" aria-label="${label}">
                <span>${label}</span>
                ${values.map(value => `<button type="button" data-key="${key}" data-value="${value}">${key === 'noise' ? Math.round(value*100)+'%' : value}</button>`).join('')}
              </div>`).join('')}
          </div>
          <div class="lab-caption">学习率可实时调整。更改宽度或噪声会重新初始化模型。</div>
          <div class="lab-actions">
            <button type="button" data-op="play"></button>
            <button type="button" data-op="step">${icon('step')}单轮</button>
            <button type="button" data-op="reset">${icon('reset')}重置</button>
          </div>
        </div>
      </div>
      <div class="lab-foot"><span><b>CPU</b> 本机实时训练</span><span>训练集 200 · 验证集 100</span><span>双隐藏层 · tanh · Adam</span></div>`;
    host.replaceChildren(panel);
    const find = selector => panel.querySelector(selector);
    const output = key => find('[data-out="'+key+'"]');
    const action = key => find('[data-op="'+key+'"]');
    const map = find('.lab-field'), plot = find('.lab-chart');
    const buffer = document.createElement('canvas');
    const probe = find('.lab-probe'), cursor = find('.lab-cursor');
    let timer = null, geometry, model, moved = false;

    function pick(id) {
      selected = id;
      model = experiments[id] ||= experiment(id);
      moved = false;
    }
    function point(x, y) {
      if (!geometry) return;
      const {scale,w,h} = geometry;
      const maxX = (w / 2 - 9) / scale, maxY = (h / 2 - 9) / scale;
      x = Math.max(-maxX, Math.min(x, maxX));
      y = Math.max(-maxY, Math.min(y, maxY));
      model.pointer = [x,y];
      cursor.style.left = (w/2 + x*scale) + 'px';
      cursor.style.top = (h/2 - y*scale) + 'px';
      const p = model.predict(x,y);
      const readout = probe.querySelector('b');
      probe.querySelector('span').textContent = moved ? 'X ' + x.toFixed(2) + '   Y ' + y.toFixed(2) : '点击图中任意位置预测';
      readout.textContent = '预测 ' + (p >= .5 ? 'B' : 'A') + ' · ' + (Math.max(p,1-p)*100).toFixed(1) + '%';
      readout.style.color = p >= .5 ? amber : mint;
    }
    function controls() {
      const done = model.epoch >= limit;
      const running = timer !== null;
      const met = model.accuracy >= model.task.target && model.epoch > 0;
      const text = done ? '训练结束' : running ? '训练中' : model.epoch ? '已暂停' : '待训练';
      const status = text + (met ? ' · 达标' : done ? ' · 未达标' : '');
      if (output('status').textContent !== status) output('status').textContent = status;
      const play = action('play');
      const label = done ? '已完成' : running ? '暂停训练' : model.epoch ? '继续训练' : '开始训练';
      if (play.textContent !== label) play.innerHTML = icon(running ? 'pause' : 'play') + label;
      play.disabled = done;
      action('step').disabled = done || running;
      for (const button of panel.querySelectorAll('[data-task]')) {
        const id = Number(button.dataset.task);
        button.setAttribute('aria-pressed', String(id === selected));
        const earned = experiments[id]?.earned;
        button.querySelector('small').textContent = (earned ? '✓ 已达 ' : '目标 ≥ ') + tasks[id].target + '%';
      }
      for (const button of panel.querySelectorAll('[data-key]')) {
        button.setAttribute('aria-pressed', String(model[button.dataset.key] === Number(button.dataset.value)));
      }
    }
    function draw() {
      output('epoch').textContent = model.epoch;
      output('loss').textContent = model.loss.toFixed(4);
      output('accuracy').textContent = model.accuracy + '%';
      output('model').textContent = '2 → ' + model.width + ' → ' + model.width + ' → 1  ·  ' + model.size + ' 参数';
      controls();
      chart(plot, model);
      geometry = field(map, model, buffer);
      point(...model.pointer);
    }
    function pause() {
      clearInterval(timer);
      timer = null;
    }
    function tick() {
      model.advance();
      if (model.epoch >= limit) pause();
      draw();
    }
    panel.addEventListener('click', event => {
      const button = event.target.closest('button');
      if (!button || button.disabled) return;
      const {task, op, key, value} = button.dataset;
      if (op === 'play') {
        if (timer !== null) pause();
        else timer = setInterval(tick, 135);
        controls();
        return;
      }
      if (op === 'step') return tick();
      if (task !== undefined && selected !== Number(task)) {
        pause();
        pick(Number(task));
      }
      if (key && model[key] !== Number(value)) {
        model[key] = Number(value);
        if (key !== 'rate') {
          pause();
          model.reset();
        }
      }
      if (op === 'reset') {
        pause();
        model.reset();
      }
      draw();
    });
    map.addEventListener('click', event => {
      if (!geometry) return;
      const {w,h,scale} = geometry;
      const box = map.getBoundingClientRect();
      moved = true;
      point(((event.clientX-box.left)/box.width-.5)*w/scale, (.5-(event.clientY-box.top)/box.height)*h/scale);
    });
    map.addEventListener('keydown', event => {
      const arrow = {ArrowUp: [0,1], ArrowDown: [0,-1], ArrowLeft: [-1,0], ArrowRight: [1,0]}[event.key];
      if (!arrow) return;
      event.preventDefault();
      event.stopPropagation();
      moved = true;
      point(model.pointer[0] + arrow[0]*.04, model.pointer[1] + arrow[1]*.04);
    });
    pick(selected);
    draw();
    const resize = new ResizeObserver(draw);
    resize.observe(map);
    resize.observe(plot);
    return () => {
      pause();
      resize.disconnect();
      panel.remove();
    };
  };
})();
