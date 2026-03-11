import React, { useEffect, useRef, useState } from 'react';
import Matter from 'matter-js';
import { motion, AnimatePresence } from 'framer-motion';

// Pre-defined pastel colors for glowing borders
const bubbleColors = [
  'rgba(147, 197, 253, 0.8)', // soft blue
  'rgba(252, 165, 165, 0.8)', // soft red/pink
  'rgba(167, 243, 208, 0.8)', // soft mint
  'rgba(233, 213, 255, 0.8)', // soft purple
  'rgba(253, 230, 138, 0.8)', // soft yellow
];

const importantColor = 'rgba(251, 191, 36, 1)'; // Amber/Gold for important tasks

const PhysicsCanvas = ({ tasks, removeTask }) => {
  const sceneRef = useRef(null);
  const engineRef = useRef(null);
  const renderRef = useRef(null);
  const runnerRef = useRef(null);
  
  // Keep track of which tasks have been added to the physics world
  const bodiesMap = useRef({});
  // React state to hold the synchronised transforms for purely DOM rendering
  const [bubbleTransforms, setBubbleTransforms] = useState({});
  // State for particle burst effects
  const [particles, setParticles] = useState([]);

  useEffect(() => {
    // 1. Setup Matter.js Engine
    const engine = Matter.Engine.create();
    engine.world.gravity.y = 0; // Zero gravity
    engineRef.current = engine;

    // 2. Setup Render - making it invisible for actual bubbles, just using for canvas positioning
    const render = Matter.Render.create({
      element: sceneRef.current,
      engine: engine,
      options: {
        width: window.innerWidth,
        height: window.innerHeight,
        wireframes: false,
        background: 'transparent'
      }
    });
    render.options.wireframes = false;
    renderRef.current = render;

    // 3. Create boundaries (invisible walls)
    const wallOptions = { 
      isStatic: true,
      render: { visible: false },
      restitution: 0.8, // Make walls bouncy too
      friction: 0
    };

    const thickness = 60;
    const padding = 20; // Padding to prevent clinging exactly to the visual edge
    const createWalls = () => {
      const w = window.innerWidth;
      const h = window.innerHeight;
      return [
        Matter.Bodies.rectangle(w / 2, -thickness / 2 + padding, w, thickness, wallOptions), // Top
        Matter.Bodies.rectangle(w / 2, h + thickness / 2 - padding, w, thickness, wallOptions), // Bottom
        Matter.Bodies.rectangle(-thickness / 2 + padding, h / 2, thickness, h, wallOptions), // Left
        Matter.Bodies.rectangle(w + thickness / 2 - padding, h / 2, thickness, h, wallOptions) // Right
      ];
    };

    let walls = createWalls();
    Matter.World.add(engine.world, walls);

    // 4. Mouse Constraint for Interactivity (Drag and Drop)
    // The canvas overlays with pointer-events-auto but opacity 0, so it receives all DOM mouse events
    const mouse = Matter.Mouse.create(render.canvas);
    const mouseConstraint = Matter.MouseConstraint.create(engine, {
      mouse: mouse,
      constraint: {
        stiffness: 0.2, // Smooth, slightly rubbery pulling
        render: {
          visible: false
        }
      }
    });

    // Let Matter.js know about the pixel ratio or CSS scaling if necessary
    Matter.Mouse.setScale(mouse, { x: 1, y: 1 });
    Matter.World.add(engine.world, mouseConstraint);
    
    // Change cursor dynamically when hovering over a physics object
    Matter.Events.on(mouseConstraint, 'mousemove', (e) => {
      const found = Matter.Query.point(Matter.Composite.allBodies(engine.world), e.mouse.position);
      if (found.length > 0 && !found[0].isStatic) {
        render.canvas.style.cursor = 'grab';
      } else {
        render.canvas.style.cursor = 'default';
      }
    });
    Matter.Events.on(mouseConstraint, 'mousedown', () => {
      const found = Matter.Query.point(Matter.Composite.allBodies(engine.world), mouse.position);
      if (found.length > 0 && !found[0].isStatic) {
        render.canvas.style.cursor = 'grabbing';
      }
    });
    Matter.Events.on(mouseConstraint, 'mouseup', (event) => {
      render.canvas.style.cursor = 'default';
    });
    
    // Double click detection to pop bubble
    let lastClickTime = 0;
    let lastClickedBody = null;
    
    // Instead of raw DOM events, intercept through Matter mouse object
    render.canvas.addEventListener('mousedown', (e) => {
      const currentTime = new Date().getTime();
      const timeDiff = currentTime - lastClickTime;
      
      const found = Matter.Query.point(Matter.Composite.allBodies(engine.world), mouse.position);
      if (found.length > 0 && !found[0].isStatic) {
        const clickedBody = found[0];
        
        if (timeDiff < 300 && lastClickedBody === clickedBody) {
          // Double click detected!
          popBubble(clickedBody);
        }
        
        lastClickedBody = clickedBody;
      } else {
        lastClickedBody = null;
      }
      
      lastClickTime = currentTime;
    });

    // 5. Synchronization & Anti-Gravity loop
    Matter.Events.on(engine, 'beforeUpdate', () => {
      // Apply constant small upward force (anti-gravity / cloud effect)
      const bodies = Matter.Composite.allBodies(engine.world);
      for (const body of bodies) {
        if (!body.isStatic && body.customId) {
          // A tiny upward force relative to their mass so big and small bubbles float equally slowly
          Matter.Body.applyForce(body, body.position, { x: 0, y: -0.00003 * body.mass });
        }
      }
    });

    Matter.Events.on(engine, 'afterUpdate', () => {
      const transforms = {};
      const bodies = Matter.Composite.allBodies(engine.world);
      
      for (const body of bodies) {
        if (body.customId) {
          transforms[body.customId] = {
            x: body.position.x,
            y: body.position.y,
            angle: body.angle
          };
        }
      }
      setBubbleTransforms(transforms);
    });

    // 6. Start Render & Runner
    Matter.Render.run(render);
    const runner = Matter.Runner.create();
    Matter.Runner.run(runner, engine);
    runnerRef.current = runner;

    // 7. Handle Resize
    const handleResize = () => {
      if (!render.canvas) return;
      
      render.canvas.width = window.innerWidth;
      render.canvas.height = window.innerHeight;
      render.options.width = window.innerWidth;
      render.options.height = window.innerHeight;

      // Update walls
      Matter.World.remove(engine.world, walls);
      walls = createWalls();
      Matter.World.add(engine.world, walls);
    };

    window.addEventListener('resize', handleResize);

    // Cleanup
    return () => {
      window.removeEventListener('resize', handleResize);
      Matter.Render.stop(render);
      Matter.Runner.stop(runner);
      if (engineRef.current) {
        Matter.World.clear(engineRef.current.world);
        Matter.Engine.clear(engineRef.current);
      }
      if (render.canvas) render.canvas.remove();
      render.canvas = null;
      render.context = null;
      render.textures = {};
    };
  }, []);

  // Effect to sync added/removed tasks with physics engine
  useEffect(() => {
    if (!engineRef.current) return;

    const currentEngine = engineRef.current;
    
    // Add new tasks
    tasks.forEach((task) => {
      if (!bodiesMap.current[task.id]) {
        // Calculate radius based on text length and priority
        const baseRadius = task.isImportant ? 60 : 40; // Base size larger for important
        
        let textScale = task.text.length * 1.5;
        const multiplier = task.isImportant ? 1.5 : 1;
        
        const sizeMultiplier = Math.min(textScale * multiplier, task.isImportant ? 90 : 60);
        const radius = baseRadius + sizeMultiplier;

        // Spawn position: random X between 20% and 80%, Y between 30% and 70% of screen
        const startX = window.innerWidth * (0.2 + Math.random() * 0.6);
        const startY = window.innerHeight * (0.3 + Math.random() * 0.4);

        const bubbleBody = Matter.Bodies.circle(startX, startY, radius, {
          restitution: 0.9, // Bouncy
          friction: 0.001,
          frictionAir: Math.random() < 0.5 ? 0.015 : 0.02, // Add slight variance to damping
          density: task.isImportant ? 0.002 : 0.001,
          render: {
            visible: true,
            opacity: 0 // Hide matter native render because of glassmorphism
          }
        });

        bubbleBody.customId = task.id;
        
        // Natural initial velocity spreading outward
        const vx = (Math.random() - 0.5) * 4; // Between -2 and 2
        const vy = (Math.random() - 0.5) * 4; // Between -2 and 2
        Matter.Body.setVelocity(bubbleBody, { x: vx, y: vy });
        
        Matter.Body.setAngularVelocity(bubbleBody, (Math.random() - 0.5) * 0.1);

        Matter.World.add(currentEngine.world, bubbleBody);
        
        bodiesMap.current[task.id] = {
          body: bubbleBody,
          radius: radius,
          isImportant: task.isImportant,
          color: task.isImportant 
            ? importantColor 
            : bubbleColors[Math.floor(Math.random() * bubbleColors.length)]
        };
      }
    });

    // Cleanup strictly removed tasks
    const activeTaskIds = new Set(tasks.map(t => t.id));
    Object.keys(bodiesMap.current).forEach(id => {
      if (!activeTaskIds.has(id)) {
        // Remove from physics world
        Matter.World.remove(currentEngine.world, bodiesMap.current[id].body);
        delete bodiesMap.current[id];
      }
    });

  }, [tasks]);

  const popBubble = (body) => {
    if (!body || !body.customId) return;
    const id = body.customId;
    const bodyData = bodiesMap.current[id];
    
    if (bodyData) {
      // 1. Generate particle burst data
      const numParticles = 8;
      const newParticles = Array.from({ length: numParticles }).map((_, i) => {
        const angle = (i / numParticles) * Math.PI * 2;
        const speed = 50 + Math.random() * 50;
        return {
          id: `particle-${id}-${i}`,
          x: body.position.x,
          y: body.position.y,
          color: bodyData.color,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
        };
      });
      
      setParticles(prev => [...prev, ...newParticles]);
      
      // Remove particles after animation completes
      setTimeout(() => {
        setParticles(prev => prev.filter(p => !p.id.includes(id)));
      }, 600);
      
      // 2. Remove task from parent state (this will trigger cleanup in useEffect)
      removeTask(id);
    }
  };

  return (
    <div className="absolute inset-0 z-0 overflow-hidden">
      {/* Container for Matter.js Canvas (ON TOP TO INTERCEPT DOM MOUSE EVENTS) */}
      <div ref={sceneRef} className="absolute inset-0 opacity-0 pointer-events-auto z-10" />
      
      {/* PARTICLE LAYER (also z-0) */}
      <div className="absolute inset-0 pointer-events-none z-0">
        <AnimatePresence>
          {particles.map((p) => (
            <motion.div
              key={p.id}
              initial={{ x: p.x, y: p.y, scale: 1, opacity: 1 }}
              animate={{ 
                x: p.x + p.vx, 
                y: p.y + p.vy, 
                scale: 0, 
                opacity: 0 
              }}
              transition={{ duration: 0.5, ease: "easeOut" }}
              className="absolute w-4 h-4 rounded-full shadow-lg"
              style={{
                backgroundColor: p.color.replace('0.8', '1'),
                boxShadow: `0 0 10px ${p.color}`
              }}
            />
          ))}
        </AnimatePresence>
      </div>

      {/* DOM layer for rendering glassmorphic bubbles (MUST BE UNDER CANVAS) */}
      <div className="absolute inset-0 pointer-events-none z-0">
        <AnimatePresence>
          {tasks.map((task) => {
            const transform = bubbleTransforms[task.id];
            const bodyData = bodiesMap.current[task.id];
            
            // Only render if we have physics data
            if (!transform || !bodyData) return null;
            
            const diameter = bodyData.radius * 2;
            
            return (
              <motion.div
                key={task.id}
                initial={{ scale: 0, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                exit={{ scale: 0, opacity: 0, filter: 'blur(10px)' }}
                transition={{ type: 'spring', stiffness: 200, damping: 20 }}
                className={`absolute rounded-full flex items-center justify-center text-center p-4 backdrop-blur-md pointer-events-none overflow-hidden animate-wobble
                  ${bodyData.isImportant 
                    ? 'bg-amber-400/10 border-2 border-amber-400/50 shadow-[0_0_30px_rgba(251,191,36,0.2)] font-semibold' 
                    : 'bg-white/5 border border-white/20 shadow-[0_0_15px_rgba(255,255,255,0.1)]'
                  }`}
                style={{
                  width: `${diameter}px`,
                  height: `${diameter}px`,
                  left: 0,
                  top: 0,
                  x: transform.x - bodyData.radius,
                  y: transform.y - bodyData.radius,
                  rotate: `${transform.angle}rad`,
                  // Pastel glow effect
                  boxShadow: bodyData.isImportant 
                    ? `inset 0 0 35px rgba(251,191,36,0.3), 0 0 25px rgba(251,191,36,0.5)`
                    : `inset 0 0 20px ${bodyData.color.replace('0.8', '0.2')}, 0 0 15px ${bodyData.color.replace('0.8', '0.4')}`,
                  borderColor: bodyData.isImportant ? 'rgba(251, 191, 36, 0.8)' : bodyData.color,
                }}
              >
                <span 
                  className={`text-white break-words max-w-full drop-shadow-md select-none ${bodyData.isImportant ? 'tracking-wider font-bold' : 'font-medium'}`}
                  style={{
                    fontSize: `${Math.max(0.8, Math.min(1.5, bodyData.radius / 45))}rem`,
                    lineHeight: 1.2
                  }}
                >
                  {task.text}
                </span>
              </motion.div>
            );
          })}
        </AnimatePresence>
      </div>

    </div>
  );
};

export default PhysicsCanvas;
