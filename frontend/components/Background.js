// Background.js - Dynamic Particle Network with Antigravity Effect
// Features: Floating particles, connection lines, mouse repulsion/attraction

const Background = {
    canvas: null,
    ctx: null,
    particles: [],
    mouse: { x: null, y: null, radius: 150 },
    config: {
        particleCount: 80, // This is overridden by createParticles, but good default
        connectionDistance: 150, // Increased from 100 for denser connections
        baseSpeed: 0.5,
        colors: {
            // Increased opacity: 0.5 -> 0.8 for particles, 0.05 -> 0.15 for lines
            light: { particle: 'rgba(31, 41, 55, 0.8)', line: 'rgba(31, 41, 55, 0.15)' },
            dark: { particle: 'rgba(184, 152, 110, 0.8)', line: 'rgba(184, 152, 110, 0.15)' }
        }
    },

    init: () => {
        Background.canvas = document.createElement('canvas');
        Background.canvas.id = 'bg-canvas';
        Background.canvas.style.position = 'fixed';
        Background.canvas.style.top = '0';
        Background.canvas.style.left = '0';
        Background.canvas.style.width = '100%';
        Background.canvas.style.height = '100%';
        Background.canvas.style.zIndex = '-1';
        Background.canvas.style.pointerEvents = 'none';
        document.body.prepend(Background.canvas);

        Background.ctx = Background.canvas.getContext('2d');

        Background.resize();
        window.addEventListener('resize', Background.resize);

        // Mouse interaction
        window.addEventListener('mousemove', (e) => {
            Background.mouse.x = e.x;
            Background.mouse.y = e.y;
        });

        window.addEventListener('mouseout', () => {
            Background.mouse.x = null;
            Background.mouse.y = null;
        });

        Background.createParticles();
        Background.animate();
    },

    resize: () => {
        Background.canvas.width = window.innerWidth;
        Background.canvas.height = window.innerHeight;
        Background.createParticles(); // Recreate on resize for distribution
    },

    createParticles: () => {
        Background.particles = [];
        const count = (window.innerWidth * window.innerHeight) / 4000; // Increased density (was 9000)

        for (let i = 0; i < count; i++) {
            const size = Math.random() * 2 + 1;
            const x = Math.random() * window.innerWidth;
            const y = Math.random() * window.innerHeight;
            const directionX = (Math.random() * 2) - 1; // -1 to 1
            const directionY = (Math.random() * 2) - 1;

            Background.particles.push({
                x, y, size, directionX, directionY,
                baseX: x, baseY: y, density: (Math.random() * 30) + 1
            });
        }
    },

    animate: () => {
        requestAnimationFrame(Background.animate);
        Background.ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);

        const isDark = document.documentElement.getAttribute('data-theme') === 'dark';
        const colors = isDark ? Background.config.colors.dark : Background.config.colors.light;

        for (let i = 0; i < Background.particles.length; i++) {
            let p = Background.particles[i];

            // Movement
            p.x += p.directionX * Background.config.baseSpeed;
            p.y += p.directionY * Background.config.baseSpeed;

            // Bounce off edges
            if (p.x < 0 || p.x > window.innerWidth) p.directionX *= -1;
            if (p.y < 0 || p.y > window.innerHeight) p.directionY *= -1;

            // Mouse Interaction (Antigravity / Repulsion)
            if (Background.mouse.x != null) {
                let dx = Background.mouse.x - p.x;
                let dy = Background.mouse.y - p.y;
                let distance = Math.sqrt(dx * dx + dy * dy);

                // Stronger repulsion zone
                const repulsionRadius = Background.mouse.radius * 1.5;

                if (distance < repulsionRadius) {
                    const forceDirectionX = dx / distance;
                    const forceDirectionY = dy / distance;

                    // Inverse square law-ish force for punchier effect
                    const force = (repulsionRadius - distance) / repulsionRadius;
                    const strength = force * force * 15; // Increased strength

                    p.directionX -= forceDirectionX * strength * 0.5;
                    p.directionY -= forceDirectionY * strength * 0.5;

                    // Clamp speed to prevent exploding particles
                    const maxSpeed = 5;
                    const speed = Math.sqrt(p.directionX * p.directionX + p.directionY * p.directionY);
                    if (speed > maxSpeed) {
                        p.directionX = (p.directionX / speed) * maxSpeed;
                        p.directionY = (p.directionY / speed) * maxSpeed;
                    }
                }
            }

            // Friction to return to normal speed
            p.directionX *= 0.98;
            p.directionY *= 0.98;

            // Minimum speed maintenance
            const currentSpeed = Math.sqrt(p.directionX * p.directionX + p.directionY * p.directionY);
            if (currentSpeed < Background.config.baseSpeed) {
                p.directionX = (p.directionX / currentSpeed) * Background.config.baseSpeed;
                p.directionY = (p.directionY / currentSpeed) * Background.config.baseSpeed;
            }

            // Draw Particle
            Background.ctx.beginPath();
            Background.ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
            Background.ctx.fillStyle = colors.particle;
            Background.ctx.fill();

            // Draw Connections
            for (let j = i; j < Background.particles.length; j++) {
                let p2 = Background.particles[j];
                let dx = p.x - p2.x;
                let dy = p.y - p2.y;
                let distance = Math.sqrt(dx * dx + dy * dy);

                if (distance < Background.config.connectionDistance) {
                    Background.ctx.beginPath();
                    Background.ctx.strokeStyle = colors.line;
                    Background.ctx.lineWidth = 1;
                    Background.ctx.moveTo(p.x, p.y);
                    Background.ctx.lineTo(p2.x, p2.y);
                    Background.ctx.stroke();
                }
            }
        }
    }
};

// Initialize on load
document.addEventListener('DOMContentLoaded', Background.init);
