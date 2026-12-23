function createOrb(canvas, button) {
    const context = canvas.getContext('2d');
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
    const fullTurn = Math.PI * 2;
    let inputLevel = 0;
    let pointerX = 0;
    let pointerY = 0;
    let leanX = 0;
    let leanY = 0;
    let lastFrame = 0;
    let frame;

    const liquid = createLiquidSurface();

    function paintCore(radius, time) {
        const sphere = new Path2D();
        sphere.arc(0, 0, radius, 0, fullTurn);

        context.save();
        context.clip(sphere);
        const surface = liquid.render(time, leanX, leanY, motion.matches ? 0 : inputLevel);
        context.drawImage(surface, -radius, -radius, radius * 2, radius * 2);
        context.restore();

        const rim = context.createLinearGradient(-radius, -radius, radius, radius);
        rim.addColorStop(0, '#96c7aa');
        rim.addColorStop(0.38, '#366a55');
        rim.addColorStop(0.75, '#244339');
        rim.addColorStop(1, '#6ea28b');
        context.lineWidth = 1;
        context.strokeStyle = rim;
        context.stroke(sphere);
    }

    function paint(now) {
        const width = canvas.clientWidth;
        const height = canvas.clientHeight;
        if (!width || !height || !context) return;
        const scale = window.devicePixelRatio || 1;
        const pixelWidth = Math.round(width * scale);
        const pixelHeight = Math.round(height * scale);
        if (canvas.width !== pixelWidth || canvas.height !== pixelHeight) {
            canvas.width = pixelWidth;
            canvas.height = pixelHeight;
        }

        const time = motion.matches ? 0 : now / 1000;
        leanX += ((motion.matches ? 0 : pointerX) - leanX) * 0.15;
        leanY += ((motion.matches ? 0 : pointerY) - leanY) * 0.15;
        const size = Math.min(width, height);
        const radius = size / 2 - 1;

        context.setTransform(scale, 0, 0, scale, 0, 0);
        context.clearRect(0, 0, width, height);
        context.save();
        context.translate(width * 0.5, height * 0.5);
        paintCore(radius, time);
        context.restore();
    }

    function animate(now) {
        if (now - lastFrame >= 30) {
            paint(now);
            lastFrame = now;
        }
        frame = requestAnimationFrame(animate);
    }

    function updateAnimation() {
        cancelAnimationFrame(frame);
        paint(performance.now());
        if (!motion.matches && !document.hidden) frame = requestAnimationFrame(animate);
    }

    button.addEventListener('pointermove', (event) => {
        const bounds = button.getBoundingClientRect();
        pointerX = (event.clientX - bounds.left) / bounds.width * 2 - 1;
        pointerY = (event.clientY - bounds.top) / bounds.height * 2 - 1;
    });
    button.addEventListener('pointerleave', () => {
        pointerX = 0;
        pointerY = 0;
    });
    new ResizeObserver(() => paint(performance.now())).observe(canvas);
    motion.addEventListener('change', updateAnimation);
    document.addEventListener('visibilitychange', updateAnimation);
    updateAnimation();

    return {
        setLevel(level) {
            inputLevel = level;
        }
    };
}

function createLiquidSurface() {
    const size = 112;
    const surface = document.createElement('canvas');
    surface.width = size;
    surface.height = size;
    const context = surface.getContext('2d');
    const image = context.createImageData(size, size);
    const coordinates = Float32Array.from({ length: size }, (_, i) => 2 * (i + 0.5) / size - 1);
    const ground = new Float32Array(size * size);
    const height = new Float32Array(size * size);
    let wave = new Float32Array(size * size);
    let previous = new Float32Array(size * size);
    let lastImpulse = -1;
    let lastTime = -1;

    for (let row = 0; row < size; row++) {
        for (let column = 0; column < size; column++) {
            ground[row * size + column] = Math.sqrt(Math.max(0, 1 - coordinates[column] ** 2 - coordinates[row] ** 2));
        }
    }

    function advanceRipples(time, level) {
        if (time === 0 || time < lastTime) {
            wave.fill(0);
            previous.fill(0);
            lastImpulse = -1;
        }
        if (time === lastTime) return;
        lastTime = time;

        const pressure = Math.min(0.9, Math.max(0, level - 0.015) * 8);
        if (pressure && time - lastImpulse > 0.15) {
            lastImpulse = time;
            const x = Math.round(size * (0.5 + 0.17 * Math.sin(time * 4.9)));
            const y = Math.round(size * (0.54 + 0.13 * Math.cos(time * 3.4)));
            for (let dy = -7; dy <= 7; dy++) {
                for (let dx = -7; dx <= 7; dx++) {
                    wave[(y + dy) * size + x + dx] -= pressure * 0.026 * Math.exp(-(dx * dx + dy * dy) / 18);
                }
            }
        }

        // Move the disturbance out to neighboring cells, with damping as it travels.
        for (let row = 1; row < size - 1; row++) {
            for (let column = 1; column < size - 1; column++) {
                const i = row * size + column;
                const center = wave[i];
                const neighbors = wave[i - 1] + wave[i + 1] + wave[i - size] + wave[i + size];
                previous[i] = (2 * center - previous[i] + 0.29 * (neighbors - 4 * center)) * 0.973;
            }
        }
        [wave, previous] = [previous, wave];
    }

    function render(time, pointerX, pointerY, level) {
        advanceRipples(time, level);
        const t = time * 0.92;

        // Cross-currents with warped coordinates create irregular pools and seams.
        for (let row = 0; row < size; row++) {
            const y = coordinates[row];
            for (let column = 0; column < size; column++) {
                const x = coordinates[column];
                const i = row * size + column;
                const u = x + 0.24 * Math.sin(3.3 * y + t) + 0.12 * Math.cos(2.7 * x - 4.2 * y - t * 0.64);
                const v = y + 0.19 * Math.cos(3.8 * x - t * 0.72) + 0.13 * Math.sin(5.2 * y + 1.8 * x + t);
                height[i] = 0.076 * Math.sin(5.2 * u + 3.6 * v - t)
                    + 0.061 * Math.cos(5.7 * v - 2.9 * u + t * 0.83)
                    + 0.025 * Math.sin(8.2 * u - 7.1 * v + t * 1.05)
                    + wave[i];
            }
        }

        const lightX = -0.38 + pointerX * 0.22 + 0.13 * Math.sin(t * 0.66);
        const lightY = -0.44 + pointerY * 0.20 + 0.10 * Math.sin(t * 0.52);
        const pixels = image.data;
        for (let row = 1; row < size - 1; row++) {
            const y = coordinates[row];
            for (let column = 1; column < size - 1; column++) {
                const x = coordinates[column];
                const i = row * size + column;
                const depth = ground[i];
                const pixel = i * 4;
                if (!depth) {
                    // Color the padded edge so the display canvas can clip a clean circle.
                    pixels[pixel] = 7;
                    pixels[pixel + 1] = 36;
                    pixels[pixel + 2] = 28;
                    pixels[pixel + 3] = 255;
                    continue;
                }

                // Use the local surface slope to bend the reflected light.
                const nx = 0.57 * x - 29 * (height[i + 1] - height[i - 1]);
                const ny = 0.57 * y - 29 * (height[i + size] - height[i - size]);
                const nz = 0.46 + depth * 0.54;
                const normal = Math.sqrt(nx * nx + ny * ny + nz * nz);
                const primary = Math.max(0, (nx * lightX + ny * lightY + nz * 0.81) / normal);
                const secondary = Math.max(0, (nx * 0.56 + ny * 0.41 + nz * 0.68) / normal);
                const reflection = Math.min(1, primary ** 25 * 0.73 + secondary ** 39 * 0.50);
                const transmitted = 0.15 + 0.31 * depth + 0.25 * primary + 1.24 * height[i];
                const edge = (1 - depth) ** 2 * 0.30;

                pixels[pixel] = 3 + transmitted * 30 + reflection * 188 + edge * 54;
                pixels[pixel + 1] = 18 + transmitted * 136 + reflection * 112 + edge * 117;
                pixels[pixel + 2] = 16 + transmitted * 70 + reflection * 151 + edge * 79;
                pixels[pixel + 3] = 255;
            }
        }
        context.putImageData(image, 0, 0);
        return surface;
    }

    return { render };
}
