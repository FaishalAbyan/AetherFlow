import React, { useState } from 'react';
import { Plus, Star } from 'lucide-react';
import PhysicsCanvas from './components/PhysicsCanvas';

function App() {
  const [tasks, setTasks] = useState([]);
  const [inputValue, setInputValue] = useState('');
  const [isFocused, setIsFocused] = useState(false);
  const [isImportant, setIsImportant] = useState(false);

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && inputValue.trim()) {
      const newTask = {
        id: `task-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
        text: inputValue.trim(),
        isImportant: isImportant,
        createdAt: Date.now()
      };
      setTasks(prev => [...prev, newTask]);
      setInputValue(''); // Clear input after spawn
      setIsImportant(false); // Reset priority
    }
  };

  const removeTask = (idToRemove) => {
    setTasks(prev => prev.filter(task => task.id !== idToRemove));
  };

  return (
    <main className="relative w-full h-screen overflow-hidden font-sans">
      {/* Background grain overlay */}
      <div className="grain-overlay pointer-events-none" />
      
      {/* Physics World Layer */}
      <PhysicsCanvas tasks={tasks} removeTask={removeTask} />
      
      {/* Empty State */}
      <div 
        className={`absolute inset-0 z-0 flex items-center justify-center pointer-events-none transition-opacity duration-1000 ${tasks.length === 0 ? 'opacity-100' : 'opacity-0'}`}
      >
        <p className="text-white/40 font-light tracking-wide text-lg text-center select-none">
          Your sky is clear.<br/>Add a task to start.
        </p>
      </div>

      {/* UI Layer */}
      <div className="absolute inset-0 z-10 w-full h-full flex flex-col items-center justify-between pointer-events-none pb-12 pt-20">
        
        {/* Header / Brand */}
        <div className="flex flex-col items-center opacity-80 transition-opacity duration-1000 hover:opacity-100">
          <h1 className="text-4xl md:text-5xl font-light tracking-widest text-white/90 drop-shadow-lg select-none">
            FLOATING
          </h1>
          <h2 className="text-sm md:text-base font-normal tracking-[0.3em] text-white/50 mt-2 select-none uppercase">
            Zero Gravity Tasks
          </h2>
        </div>

        {/* Input Bar Overlay (Glassmorphic) */}
        <div className="pointer-events-auto w-full max-w-lg px-6">
          <div 
            className={`
              relative flex items-center w-full rounded-2xl p-2
              backdrop-blur-md transition-all duration-300 ease-out
              ${isFocused 
                ? 'bg-white/15 border border-white/40 shadow-[0_8px_32px_rgba(255,255,255,0.15)] scale-[1.02]' 
                : 'bg-white/5 border border-white/20 shadow-[0_4px_24px_rgba(0,0,0,0.2)] hover:bg-white/10 hover:border-white/30'}
            `}
          >
            {/* Priority Toggle */}
            <button
              onClick={() => setIsImportant(!isImportant)}
              className={`
                p-3 rounded-xl flex items-center justify-center transition-all duration-300 cursor-pointer
                ${isImportant 
                  ? 'bg-amber-400/20 text-amber-400 shadow-[0_0_15px_rgba(251,191,36,0.2)]' 
                  : 'text-white/40 hover:text-white/80 hover:bg-white/5'}
              `}
              aria-label="Toggle importance"
            >
              <Star 
                size={20} 
                strokeWidth={2.5} 
                fill={isImportant ? 'currentColor' : 'none'} 
              />
            </button>

            <input
              type="text"
              value={inputValue}
              onChange={(e) => setInputValue(e.target.value)}
              onKeyDown={handleKeyDown}
              onFocus={() => setIsFocused(true)}
              onBlur={() => setIsFocused(false)}
              placeholder="Type a new task and hit Enter..."
              className="w-full bg-transparent border-none outline-none text-white placeholder:text-white/40 px-4 py-3 text-lg font-light tracking-wide"
            />
            
            <button 
              onClick={() => handleKeyDown({ key: 'Enter' })}
              className={`
                p-3 rounded-xl flex items-center justify-center transition-all duration-300
                ${inputValue.trim() 
                  ? (isImportant ? 'bg-amber-400/80 text-white shadow-[0_0_15px_rgba(251,191,36,0.4)] hover:bg-amber-400' : 'bg-white/20 text-white hover:bg-white/30 cursor-pointer shadow-[0_0_15px_rgba(255,255,255,0.2)]') 
                  : 'bg-white/5 text-white/30 cursor-not-allowed'}
              `}
              disabled={!inputValue.trim()}
              aria-label="Add task"
            >
              <Plus size={20} strokeWidth={2.5} />
            </button>
          </div>
          
          <p className="text-center text-white/30 text-xs mt-4 tracking-wider select-none">
            PRESS ENTER TO SPAWN A BUBBLE
          </p>
        </div>

      </div>
    </main>
  );
}

export default App;
