// src/App.jsx
import { useState, useEffect } from 'react';
// Importamos los datos desde nuestro archivo separado
import { courseTypes, offeringTypes, curriculum } from './data';

// Componente del icono Candado
const Lock = () => (
  <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <rect width="18" height="11" x="3" y="11" rx="2" ry="2"/>
    <path d="M7 11V7a5 5 0 0 1 10 0v4"/>
  </svg>
);

function App() {
  // --- ESTADO ---
  const [completedCourses, setCompletedCourses] = useState(() => {
    const saved = localStorage.getItem('avanceMalla');
    return saved ? new Set(JSON.parse(saved)) : new Set();
  });

  useEffect(() => {
    localStorage.setItem('avanceMalla', JSON.stringify([...completedCourses]));
  }, [completedCourses]);

  // --- LÓGICA ---
  const isCourseUnlocked = (course) => {
    if (course.prerequisites.length === 0) return true;
    return course.prerequisites.every(prereq => completedCourses.has(prereq));
  };

  const toggleCourse = (course) => {
    if (!isCourseUnlocked(course)) return;
    setCompletedCourses(prev => {
      const newSet = new Set(prev);
      if (newSet.has(course.code)) newSet.delete(course.code);
      else newSet.add(course.code);
      return newSet;
    });
  };

  const getTotalCredits = () => {
    return curriculum.reduce((total, sem) => 
      total + sem.courses.reduce((semTotal, course) => semTotal + course.credits, 0), 0
    );
  };

  const getCompletedCredits = () => {
    let total = 0;
    curriculum.forEach(sem => {
      sem.courses.forEach(course => {
        if (completedCourses.has(course.code)) total += course.credits;
      });
    });
    return total;
  };

  const getProgress = () => {
    const total = getTotalCredits();
    const completed = getCompletedCredits();
    return Math.round((completed / total) * 100);
  };

  const getCourseByCode = (code) => {
    for (const semester of curriculum) {
      const course = semester.courses.find(c => c.code === code);
      if (course) return course;
    }
    return null;
  };

  const getTooltipText = (course, isUnlocked) => {
    let text = `${course.name}\n${course.code} - ${course.credits} créditos\n\n`;
    if (course.offering !== 'unknown') {
      text += `${offeringTypes[course.offering].name}\n\n`;
    }
    if (!isUnlocked && course.prerequisites.length > 0) {
      text += `Requisitos:\n${course.prerequisites.map(p => getCourseByCode(p)?.name || p).join('\n')}`;
    }
    return text;
  };

  const limpiarTodo = () => {
    if (window.confirm('¿Estás seguro de que quieres borrar todo el progreso?')) {
      setCompletedCourses(new Set());
      localStorage.removeItem('avanceMalla'); 
    }
  };

  // --- RENDERIZADO (UI) ---
  return (
    <div className="min-h-screen bg-gray-100 px-8 py-10">
      <div className="max-w-[1000px] mx-auto bg-white rounded-xl shadow-xl p-6">
        
      {/* Header */}
        <div className="text-center mb-6">
          <h1 className="text-3xl font-bold text-gray-800 mb-1">Malla Curricular 2026</h1>
          <h2 className="text-xl text-gray-600 mb-4">Ingeniería Estadística - Universidad de Concepción</h2>
          
          {/* NUEVO LINK AQUÍ */}
          <a 
            href="https://admision.udec.cl/ingenieria-estadistica/" 
            target="_blank" 
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 bg-blue-50 text-blue-700 px-4 py-1.5 rounded-full text-sm font-semibold hover:bg-blue-100 transition-colors border border-blue-200"
          >
            <span>Ver ficha oficial de la carrera</span>
            {/* Icono de enlace externo */}
            <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"></path>
              <polyline points="15 3 21 3 21 9"></polyline>
              <line x1="10" y1="14" x2="21" y2="3"></line>
            </svg>
          </a>
        </div>

        {/* Leyenda Años */}
        <div className="grid grid-cols-5 gap-2 mb-2">
          {[1, 2, 3, 4, 5].map(year => (
            <div key={year} className="bg-gray-600 text-white text-center py-2 font-bold rounded">Año {year}</div>
          ))}
        </div>

        {/* Leyenda Semestres */}
        <div className="grid grid-cols-10 gap-2 mb-2">
          {['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X'].map((sem, idx) => (
            <div key={idx} className="bg-gray-300 text-gray-800 text-center py-2 font-semibold text-sm rounded">{sem}</div>
          ))}
        </div>

        {/* Malla */}
        <div className="grid grid-cols-10 gap-4 mb-8">
          {curriculum.map((semester) => (
            <div key={semester.semester} className="space-y-2">
              {semester.courses.map((course) => {
                const isCompleted = completedCourses.has(course.code);
                const isUnlocked = isCourseUnlocked(course);
                const offeringBorder = course.offering !== 'unknown' ? offeringTypes[course.offering].border : '';
                
                return (
                  <button
                    key={course.code}
                    onClick={() => toggleCourse(course)}
                    disabled={!isUnlocked}
                    style={{ backgroundColor: courseTypes[course.type].color }}
                    className={`w-full text-left p-2 rounded transition-all relative border-2 hover:scale-105 hover:shadow-lg ${
                      !isUnlocked 
                        ? 'cursor-not-allowed opacity-40 border-red-500' 
                        : isCompleted 
                          ? `opacity-50 ring-2 ring-green-500 ${offeringBorder}` 
                          : offeringBorder
                    } ${['language','programming','other'].includes(course.type) ? 'text-gray-900' : 'text-white'}`}
                    title={getTooltipText(course, isUnlocked)}
                  >
                    <div className={['language','programming','other'].includes(course.type) ? 'text-gray-900' : 'text-white'}>
                      <div className="text-xs font-bold mb-1">{course.code}</div>
                      <div className="text-[10px] leading-tight line-clamp-3 mb-1">{course.name}</div>
                      <div className={`absolute top-1 right-1 bg-[#ededed] rounded-full w-5 h-5 flex items-center justify-center text-[10px] font-bold ${
                        ['language','programming','other'].includes(course.type) ? 'text-gray-900' : 'text-gray-800'
                      }`}>
                        {course.credits}
                      </div>
                      
                      {!isUnlocked && (
                        <div className="absolute inset-0 flex items-center justify-center bg-black/50 rounded">
                          <Lock />
                        </div>
                      )}
                      
                      {isCompleted && isUnlocked && (
                        <div className="absolute inset-0 flex items-center justify-center bg-black/30 rounded">
                          <div className="bg-green-500 rounded-full p-1">
                            <svg className="w-4 h-4 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" />
                            </svg>
                          </div>
                        </div>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          ))}
        </div>

        {/* Leyenda Inferior */}
        {/* Leyenda Inferior */}
        <div className="bg-white rounded-xl shadow p-6 mb-6">
          <h3 className="font-bold text-gray-800 mb-6 text-center text-lg">Leyenda</h3>
          
          <div className="max-w-4xl mx-auto grid grid-cols-1 md:grid-cols-2 gap-8">
            {/* Columna 1: Tipos de Asignatura */}
            <div className="flex flex-col items-center">
              <p className="text-sm font-semibold text-gray-700 mb-4">Tipo de asignatura</p>
              <div className="grid grid-cols-2 gap-x-6 gap-y-3">
                {Object.entries(courseTypes).map(([key, value]) => (
                  <div key={key} className="flex items-center gap-2">
                    <div className="w-6 h-6 rounded" style={{ backgroundColor: value.color }} />
                    <span className="text-sm text-gray-700 whitespace-nowrap">{value.name}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Columna 2: Cuándo se dicta */}
            <div className="flex flex-col items-center">
              <p className="text-sm font-semibold text-gray-700 mb-4">Cuándo se dicta</p>
              <div className="grid grid-cols-2 gap-x-6 gap-y-3">
                <div className="flex items-center gap-2">
                  <div className={`w-6 h-6 rounded border-4 ${offeringTypes.both.border} bg-white`} />
                  <span className="text-sm text-gray-700">Ambos semestres</span>
                </div>
                <div className="flex items-center gap-2">
                  <div className={`w-6 h-6 rounded border-4 ${offeringTypes.odd.border} bg-white`} />
                  <span className="text-sm text-gray-700">Semestre impar</span>
                </div>
                <div className="flex items-center gap-2">
                  <div className={`w-6 h-6 rounded border-4 ${offeringTypes.even.border} bg-white`} />
                  <span className="text-sm text-gray-700">Semestre par</span>
                </div>
                <div className="flex items-center gap-2">
                  <div className="w-6 h-6 rounded bg-gray-400 flex items-center justify-center">
                    <Lock />
                  </div>
                  <span className="text-sm text-gray-700">Bloqueado</span>
                </div>
              </div>
            </div>
          </div>
        </div>
        {/* Panel de Control */}
        <div className="bg-white rounded-lg shadow p-6">
          <div className="flex flex-col md:flex-row justify-between items-end mb-4 gap-4">
            <div className="text-center md:text-left w-full md:w-auto">
              <h3 className="text-xl font-bold text-gray-800">
                Créditos aprobados: {getCompletedCredits()} ({getProgress()}%)
              </h3>
              <p className="text-sm text-gray-500">Total ramos aprobados: {completedCourses.size}</p>
            </div>
            <button 
              onClick={limpiarTodo}
              className="flex items-center gap-2 bg-red-50 hover:bg-red-100 text-red-600 px-4 py-2 rounded-lg transition-colors text-sm font-semibold border border-red-200"
            >
              Limpiar todo
            </button>
          </div>
          <div className="w-full bg-gray-300 rounded-full h-6 mb-2">
            <div 
              className="bg-gradient-to-r from-blue-800 to-sky-400 h-6 rounded-full transition-all duration-500 flex items-center justify-center text-white text-sm font-bold"
              style={{ width: `${getProgress()}%` }}
            >
              {getProgress() > 5 && `${getProgress()}%`}
            </div>
          </div>
        </div>

        {/* --- NUEVO MENSAJE AQUÍ --- */}
        <p className="text-center text-xs text-gray-400 mt-6 italic">
          * Información referencial. Podría ser modificada por la universidad.
        </p>

      </div>
    </div>
  );
}

export default App;