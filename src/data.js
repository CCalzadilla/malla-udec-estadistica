// src/data.js

export const courseTypes = {
    math: { color: '#11296b', name: 'Matemáticas' },
    stats: { color: '#00509d', name: 'Estadística' },
    programming: { color: '#ffcb05', name: 'Programación/Datos' },
    language: { color: '#ffdb57', name: 'Idiomas' },
    elective: { color: '#00509d', name: 'Electivo' },
    project: { color: '#11296b', name: 'Proyecto' },
    other: { color: '#ffcb05', name: 'Otros' }
};

export const offeringTypes = {
    both: { border: 'border-green-600 border-dashed', name: 'Se dicta en ambos semestres' },
    odd: { border: 'border-gray-700 border-dashed', name: 'Se dicta solo en semestre impar' },
    even: { border: 'border-gray-500 border-dashed', name: 'Se dicta solo en semestre par' },
    unknown: { border: 'border-gray-300 border-dashed', name: 'Información no disponible' }
};

export const curriculum = [
    // ... PEGA AQUÍ TU LISTA GIGANTE DE RAMOS (IDÉNTICA A LA ANTERIOR) ...
    // (Por espacio no la pego de nuevo, pero es copiar y pegar el array curriculum completo)
    {
       semester: 1, year: 1,
      courses: [
        { code: '527002', name: 'Cálculo', type: 'math', credits: 5, prerequisites: [], offering: 'both' },
        { code: '527001', name: 'Álgebra', type: 'math', credits: 5, prerequisites: [], offering: 'both' },
        { code: '523103', name: 'Análisis Exploratorio de Datos I', type: 'stats', credits: 4, prerequisites: [], offering: 'odd' },
        { code: '523104', name: 'Introducción a la Ingeniería Estadística', type: 'other', credits: 3, prerequisites: [], offering: 'odd' }
      ]
    },
    {
      semester: 2, year: 1,
      courses: [
        { code: '920220', name: 'Habilidades Comunicativas en Ciencia de Datos', type: 'other', credits: 2, prerequisites: [], offering: 'unknown' },
        { code: '201', name: 'Complementaria 1', type: 'elective', credits: 2, prerequisites: [], offering: 'unknown' },
        { code: '527052', name: 'Cálculo Diferencial e Integral', type: 'math', credits: 8, prerequisites: ['527002'], offering: 'unknown' },
        { code: '527051', name: 'Álgebra Lineal', type: 'math', credits: 5, prerequisites: ['527001'], offering: 'unknown' },
        { code: '523152', name: 'Análisis Exploratorio de Datos II', type: 'stats', credits: 5, prerequisites: ['523103', '523104'], offering: 'unknown' }
      ]
    },
    {
      semester: 3, year: 2,
      courses: [
        { code: '523223', name: 'Probabilidades I', type: 'stats', credits: 4, prerequisites: ['527052'], offering: 'unknown' },
        { code: '527110', name: 'Cálculo III', type: 'math', credits: 5, prerequisites: ['527052', '527051'], offering: 'unknown' },
        { code: '523224', name: 'Lenguaje de Programación para Estadísticos', type: 'programming', credits: 5, prerequisites: ['523152'], offering: 'unknown' },
        { code: '734047', name: 'Inglés Comunicativo 1 Nivel Principiante', type: 'language', credits: 2, prerequisites: ['920220'], offering: 'unknown' },
        { code: '731653', name: 'Escritura Académica y Profesional en Ciencia de Datos', type: 'other', credits: 2, prerequisites: [], offering: 'unknown' }
      ]
    },
    {
      semester: 4, year: 2,
      courses: [
        { code: '523253', name: 'Inferencia Estadística I', type: 'stats', credits: 4, prerequisites: ['523223'], offering: 'unknown' },
        { code: '523254', name: 'Probabilidades II', type: 'stats', credits: 4, prerequisites: ['523223'], offering: 'unknown' },
        { code: '523255', name: 'Gestión y Arquitectura de Bases de Datos', type: 'programming', credits: 4, prerequisites: ['523224'], offering: 'unknown' },
        { code: '734048', name: 'Inglés Comunicativo 2 Nivel Elemental', type: 'language', credits: 2, prerequisites: ['734047'], offering: 'unknown' },
        { code: '523256', name: 'Investigación de Operaciones', type: 'other', credits: 4, prerequisites: ['527051'], offering: 'unknown' }
      ]
    },
    {
      semester: 5, year: 3,
      courses: [
        { code: '523304', name: 'Inferencia Estadística II', type: 'stats', credits: 4, prerequisites: ['523253', '523254'], offering: 'unknown' },
        { code: '523306', name: 'Muestreo y Encuestas', type: 'stats', credits: 5, prerequisites: ['523253'], offering: 'unknown' },
        { code: '523322', name: 'Gestión y Control Estadístico de la Calidad', type: 'stats', credits: 4, prerequisites: ['523253'], offering: 'unknown' },
        { code: '734049', name: 'Inglés Comunicativo 3 Nivel Básico', type: 'language', credits: 2, prerequisites: ['734048'], offering: 'unknown' },
        { code: '523324', name: 'Storytelling con Datos', type: 'other', credits: 4, prerequisites: ['920220', '731653', '523255'], offering: 'unknown' }
      ]
    },
    {
      semester: 6, year: 3,
      courses: [
        { code: '523354', name: 'Modelos Lineales', type: 'stats', credits: 4, prerequisites: ['523304'], offering: 'unknown' },
        { code: '523355', name: 'Métodos de Simulación y Optimización en Estadística', type: 'stats', credits: 4, prerequisites: ['523255', '523304'], offering: 'unknown' },
        { code: '523356', name: 'Métodos No-Paramétricos', type: 'stats', credits: 4, prerequisites: ['523304', '527110'], offering: 'unknown' },
        { code: '523357', name: 'Ciencia de Datos I', type: 'programming', credits: 4, prerequisites: ['523255'], offering: 'unknown' },
        { code: '101', name: 'Electiva 1', type: 'elective', credits: 4, prerequisites: [], offering: 'unknown' }
      ]
    },
    {
      semester: 7, year: 4,
      courses: [
        { code: '523408', name: 'Modelos Lineales Generalizados', type: 'stats', credits: 5, prerequisites: ['523354'], offering: 'unknown' },
        { code: '523410', name: 'Series de Tiempo', type: 'stats', credits: 4, prerequisites: ['523354'], offering: 'unknown' },
        { code: '523420', name: 'Diseño de Experimentos', type: 'stats', credits: 4, prerequisites: ['523354', '523306'], offering: 'unknown' },
        { code: '523422', name: 'Ciencia de Datos II', type: 'programming', credits: 4, prerequisites: ['523357', '523356'], offering: 'unknown' },
        { code: '102', name: 'Electiva 2', type: 'elective', credits: 4, prerequisites: [], offering: 'unknown' }
      ]
    },
    {
      semester: 8, year: 4,
      courses: [
        { code: '523450', name: 'Proyecto Integrador en Ciencia de Datos Aplicada', type: 'project', credits: 4, prerequisites: ['523422', '523420', '523408'], offering: 'unknown' },
        { code: '523451', name: 'Estadística Espacial', type: 'stats', credits: 4, prerequisites: ['523410'], offering: 'unknown' },
        { code: '523458', name: 'Econometría', type: 'stats', credits: 5, prerequisites: ['523408'], offering: 'unknown' },
        { code: '523459', name: 'Análisis Bayesiano', type: 'stats', credits: 4, prerequisites: ['523408', '523355'], offering: 'unknown' },
        { code: '523469', name: 'Análisis de Datos Multivariados', type: 'stats', credits: 5, prerequisites: ['523420'], offering: 'unknown' }
      ]
    },
    {
      semester: 9, year: 5,
      courses: [
        { code: '105', name: 'Electiva 5', type: 'elective', credits: 4, prerequisites: [], offering: 'unknown' },
        { code: '523508', name: 'Taller de Consultoría Estadística', type: 'other', credits: 4, prerequisites: ['523450', '523469'], offering: 'unknown' },
        { code: '523518', name: 'Seminario de Proyecto de Título', type: 'project', credits: 4, prerequisites: [], offering: 'unknown' },
        { code: '104', name: 'Electiva 4', type: 'elective', credits: 4, prerequisites: [], offering: 'unknown' },
        { code: '920510', name: 'Comunicación Profesional', type: 'other', credits: 2, prerequisites: [], offering: 'unknown' },
        { code: '523520', name: 'Práctica Profesional', type: 'project', credits: 4, prerequisites: [], offering: 'unknown' },
        { code: '103', name: 'Electiva 3', type: 'elective', credits: 4, prerequisites: [], offering: 'unknown' }
      ]
    },
    {
      semester: 10, year: 5,
      courses: [
        { code: '523522', name: 'Proyecto de Título', type: 'project', credits: 25, prerequisites: ['523518'], offering: 'unknown' }
      ]
    }
];

