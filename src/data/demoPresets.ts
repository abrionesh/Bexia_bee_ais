import type { BlockId, BrandProfile, EventLogItem, PlatformType, PostFormat, PostItem, PostStatus } from '../types';

export interface DemoPreset {
  id: string;
  title: string;
  city: string;
  imageUrl: string;
  brand: BrandProfile;
  posts: PostItem[];
  events: EventLogItem[];
}

interface RawPostSeed {
  blockId: BlockId;
  blockLabel: string;
  platform: PlatformType;
  format: PostFormat;
  headline: string;
  bodyText: string;
  caption: string;
  hashtags: string[];
  cta: string;
  imageSuggestion: string;
  status: PostStatus;
  errorReason?: string;
}

function buildDemoPosts(businessId: string, seeds: RawPostSeed[]): PostItem[] {
  const times = ['09:30', '12:00', '17:30', '19:00'];
  const baseDate = new Date('2026-11-24T09:00:00');
  return seeds.map((s, idx) => {
    const index = idx + 1;
    const d = new Date(baseDate);
    d.setDate(d.getDate() + Math.floor(idx * 1.4));
    const dateStr = d.toISOString().slice(0, 10);
    const timeStr = times[idx % times.length];
    return {
      id: `${businessId}_post_${index}`,
      businessId,
      ownerId: 'demo_user',
      index,
      blockId: s.blockId,
      blockLabel: s.blockLabel,
      platform: s.platform,
      format: s.format,
      headline: s.headline,
      bodyText: s.bodyText,
      caption: s.caption,
      hashtags: s.hashtags,
      cta: s.cta,
      imageSuggestion: s.imageSuggestion,
      scheduledDate: dateStr,
      scheduledTime: timeStr,
      status: s.status,
      errorReason: s.errorReason || '',
      metaReadyPayload: {
        endpoint: s.platform === 'instagram' ? 'POST /v21.0/{ig-user-id}/media' : 'POST /v21.0/{page-id}/feed',
        channel: s.platform,
        publishMode: 'simulated',
        readyForGraphApi: true,
      },
    };
  });
}

const CLINICA_SEEDS: RawPostSeed[] = [
  // Bloque 1: Propuesta de valor (1-5)
  {
    blockId: 'propuesta_valor',
    blockLabel: 'Bloque 1 · Propuesta de valor y autoridad',
    platform: 'instagram',
    format: 'carrusel',
    headline: 'Odontología conservadora pensada para tu tranquilidad',
    bodyText: 'Diapositiva 1: Diagnóstico claro sin prisas.\nDiapositiva 2: Explicación paso a paso antes de empezar.\nDiapositiva 3: Seguimiento cercano tras cada visita.',
    caption: 'Ir al dentista no debería generar dudas ni prisas. En Clínica Dental Velázquez dedicamos el tiempo necesario a explicarte cada opción de tratamiento con claridad desde la primera revisión.',
    hashtags: ['#clinicadentalmadrid', '#odontologiaconservadora', '#saludbucodental', '#madridcentro'],
    cta: 'Escríbenos para consultar disponibilidad de primera valoración.',
    imageSuggestion: 'Fotografía luminosa de la recepción con madera de roble y luz natural de mañana, transmitiendo calma.',
    status: 'publicado',
  },
  {
    blockId: 'propuesta_valor',
    blockLabel: 'Bloque 1 · Propuesta de valor y autoridad',
    platform: 'facebook',
    format: 'post',
    headline: 'Tu primera revisión con explicación visual de tu caso',
    bodyText: 'Te mostramos en pantalla cada detalle de tu revisión para que decidas con toda la información.',
    caption: 'Creemos en la transparencia médica: antes de proponer cualquier tratamiento, revisamos contigo el estado de tu boca y resolvemos todas tus preguntas sin tecnicismos.',
    hashtags: ['#saludbucal', '#dentistamadrid', '#odontologiaclara'],
    cta: 'Solicita cita previa desde nuestra web.',
    imageSuggestion: 'Plano medio de especialista conversando de forma cercana con una paciente en consulta luminosa.',
    status: 'publicado',
  },
  {
    blockId: 'propuesta_valor',
    blockLabel: 'Bloque 1 · Propuesta de valor y autoridad',
    platform: 'instagram',
    format: 'reel_guion',
    headline: 'Cómo preparamos cada consulta para evitar esperas',
    bodyText: 'Escena 1 (0-3s): Apertura de puerta y luz natural en sala.\nEscena 2 (3-10s): Preparación ordenada del gabinete.\nEscena 3 (10-18s): Saludo puntual en recepción.',
    caption: 'Respetar tu tiempo también forma parte del cuidado. Organizamos la agenda con márgenes reales para atender cada caso sin agobios.',
    hashtags: ['#clinicadental', '#atencionpersonalizada', '#madrid'],
    cta: 'Reserva tu franja horaria en el enlace de la biografía.',
    imageSuggestion: 'Vídeo vertical breve en luz cálida mostrando la entrada ordenada de la clínica.',
    status: 'programado',
  },
  {
    blockId: 'propuesta_valor',
    blockLabel: 'Bloque 1 · Propuesta de valor y autoridad',
    platform: 'facebook',
    format: 'post',
    headline: 'Enfoque preventivo antes que intervenciones innecesarias',
    bodyText: 'Cuidar el esmalte y las encías a tiempo evita tratamientos complejos en el futuro.',
    caption: 'Nuestra prioridad es conservar tus piezas naturales el máximo tiempo posible mediante revisiones periódicas e higiene profesional adaptada.',
    hashtags: ['#prevenciondental', '#higienebucal', '#velazquezmadrid'],
    cta: 'Consulta nuestros horarios de lunes a viernes.',
    imageSuggestion: 'Detalle minimalista de instrumental esterilizado sobre bandeja limpia con tonos piedra y madera.',
    status: 'programado',
  },
  {
    blockId: 'propuesta_valor',
    blockLabel: 'Bloque 1 · Propuesta de valor y autoridad',
    platform: 'instagram',
    format: 'historia',
    headline: '¿Cuándo fue tu última revisión anual?',
    bodyText: 'Encuesta rápida en Stories: Hace menos de 6 meses / Hace más de un año.',
    caption: 'Una revisión al año ayuda a detectar pequeñas molestias antes de que vayan a más.',
    hashtags: ['#revisiondental', '#habitossaludables'],
    cta: 'Responde a la encuesta o mándanos un mensaje directo.',
    imageSuggestion: 'Foto vertical suave de la sala de espera con un olivo interior y luz natural.',
    status: 'borrador',
  },
  // Bloque 2: Servicios (6-10)
  {
    blockId: 'servicios',
    blockLabel: 'Bloque 2 · Servicios y soluciones',
    platform: 'instagram',
    format: 'carrusel',
    headline: 'Ortodoncia invisible: qué valoramos en la primera visita',
    bodyText: '1. Estudio de mordida.\n2. Salud previa de encías.\n3. Objetivos estéticos y funcionales realistas.',
    caption: 'Antes de iniciar cualquier ortodoncia con alineadores transparentes, evaluamos la salud completa de tus encías y tu mordida para diseñar una planificación segura.',
    hashtags: ['#ortodonciainvisible', '#alineadores', '#clinicavelazquez'],
    cta: 'Pide cita de valoración en nuestra web.',
    imageSuggestion: 'Maqueta limpia de alineadores transparentes sobre superficie de travertino con luz suave.',
    status: 'programado',
  },
  {
    blockId: 'servicios',
    blockLabel: 'Bloque 2 · Servicios y soluciones',
    platform: 'facebook',
    format: 'post',
    headline: 'Limpieza dental profesional adaptada a dientes sensibles',
    bodyText: 'Utilizamos técnicas suaves y agua templada para cuidar tus encías sin molestias.',
    caption: 'Si evitas la higiene dental por sensibilidad al frío, dínoslo al pedir cita. Adaptamos el protocolo para que te sientas cómodo de principio a fin.',
    hashtags: ['#sensibilidaddental', '#limpiezadental', '#cuidadosdentales'],
    cta: 'Escríbenos si tienes sensibilidad y te orientamos.',
    imageSuggestion: 'Imagen tranquila de gabinete dental moderno en tonos neutros y cálidos.',
    status: 'error',
    errorReason: 'Error simulado Meta Graph API (#190): Token de página Meta pendiente de autorización.',
  },
  {
    blockId: 'servicios',
    blockLabel: 'Bloque 2 · Servicios y soluciones',
    platform: 'instagram',
    format: 'post',
    headline: 'Estética dental respetuosa con la armonía de tu sonrisa',
    bodyText: 'Pequeños ajustes en forma y tono sin perder naturalidad.',
    caption: 'Buscamos resultados proporcionados a tus facciones, respetando siempre la estructura natural del diente.',
    hashtags: ['#esteticadental', '#sonrisanatural', '#madrid'],
    cta: 'Solicita una consulta informativa sin compromiso.',
    imageSuggestion: 'Retrato natural con luz de ventana mostrando una sonrisa relajada y auténtica.',
    status: 'borrador',
  },
  {
    blockId: 'servicios',
    blockLabel: 'Bloque 2 · Servicios y soluciones',
    platform: 'facebook',
    format: 'post',
    headline: 'Rehabilitación e implantología planificada digitalmente',
    bodyText: 'Cada paso se estudia previamente para ofrecerte comodidad y previsibilidad.',
    caption: 'Recuperar la función al masticar mejora tu descanso y digestión. Te explicamos cada fase del plan de implantología adaptado a tu caso.',
    hashtags: ['#implantologia', '#saludoral', '#clinicadentalmadrid'],
    cta: 'Contacta con recepción para resolver tus dudas iniciales.',
    imageSuggestion: 'Especialista revisando planificación digital en ordenador en consulta ordenada.',
    status: 'borrador',
  },
  {
    blockId: 'servicios',
    blockLabel: 'Bloque 2 · Servicios y soluciones',
    platform: 'instagram',
    format: 'reel_guion',
    headline: '3 dudas habituales sobre el blanqueamiento dental',
    bodyText: 'Punto 1: Revisión previa obligatoria.\nPunto 2: Control de sensibilidad.\nPunto 3: Cuidados en los días posteriores.',
    caption: 'Un blanqueamiento seguro empieza siempre comprobando que no haya caries ni inflamación previa en las encías.',
    hashtags: ['#blanqueamientodental', '#odontologia', '#madridcentro'],
    cta: 'Guarda este vídeo si estás valorando un blanqueamiento.',
    imageSuggestion: 'Clip dinámico con texto claro en consulta mientras la doctora explica los 3 puntos.',
    status: 'borrador',
  },
  // Bloque 3: Educación y comunidad (11-15)
  {
    blockId: 'educacion_comunidad',
    blockLabel: 'Bloque 3 · Educación y comunidad',
    platform: 'instagram',
    format: 'carrusel',
    headline: '¿Cepillo manual o eléctrico? Lo que de verdad importa',
    bodyText: '1. Cerdas suaves siempre.\n2. Dos minutos reales sin apretar.\n3. Limpieza interdental por la noche.',
    caption: 'Más allá del tipo de cepillo, la técnica suave y la constancia nocturna marcan la diferencia en la salud de tus encías.',
    hashtags: ['#cepilladodental', '#consejosdentales', '#saludbucodental'],
    cta: 'Comparte esta guía con alguien de casa.',
    imageSuggestion: 'Composición minimalista con cepillos de cerdas suaves sobre piedra natural.',
    status: 'programado',
  },
  {
    blockId: 'educacion_comunidad',
    blockLabel: 'Bloque 3 · Educación y comunidad',
    platform: 'facebook',
    format: 'post',
    headline: '¿Por qué sangran las encías al cepillarse?',
    bodyText: 'El sangrado suele ser una señal temprana de inflamación que conviene revisar a tiempo.',
    caption: 'No normalices el sangrado al pasar el cepillo o el hilo dental. Una revisión a tiempo permite tratar la causa con medidas sencillas.',
    hashtags: ['#enciasanas', '#prevencion', '#consejosdesalud'],
    cta: 'Si llevas días notándolo, consúltanos para revisarlo.',
    imageSuggestion: 'Foto editorial serena de lavado cerámico y elementos de higiene diaria.',
    status: 'borrador',
  },
  {
    blockId: 'educacion_comunidad',
    blockLabel: 'Bloque 3 · Educación y comunidad',
    platform: 'instagram',
    format: 'post',
    headline: 'El orden importa: primero hilo o cepillo interdental, después cepillado',
    bodyText: 'Limpiar entre los dientes antes del cepillado permite que el flúor llegue mejor.',
    caption: 'Un pequeño cambio en tu rutina de noche que mejora la limpieza donde el cepillo convencional no alcanza.',
    hashtags: ['#higienedental', '#rutinanocturna', '#odontologiapreventiva'],
    cta: '¿Lo haces antes o después? Cuéntanos en comentarios.',
    imageSuggestion: 'Fotografía limpia de baño minimalista con iluminación cálida.',
    status: 'borrador',
  },
  {
    blockId: 'educacion_comunidad',
    blockLabel: 'Bloque 3 · Educación y comunidad',
    platform: 'facebook',
    format: 'post',
    headline: 'Qué hacer si se te descementa una funda o empaste',
    bodyText: 'Guarda la pieza si la conservas, evita masticar por ese lado y llama para ajustarla pronto.',
    caption: 'Ante un imprevisto dental, mantener la calma y acudir cuanto antes evita que la pieza se sensibilice o se fracture.',
    hashtags: ['#urgenciadental', '#consejospracticos', '#madrid'],
    cta: 'Llámanos en horario de clínica si necesitas atención preferente.',
    imageSuggestion: 'Plano limpio de recepción con teléfono y agenda abierta.',
    status: 'borrador',
  },
  {
    blockId: 'educacion_comunidad',
    blockLabel: 'Bloque 3 · Educación y comunidad',
    platform: 'instagram',
    format: 'historia',
    headline: 'Mito o realidad: ¿el limón blanquea los dientes?',
    bodyText: 'Realidad: El ácido cítrico erosiona el esmalte y aumenta la sensibilidad.',
    caption: 'Evita remedios caseros abrasivos; protegen muy poco y desgastan el esmalte de forma irreversible.',
    hashtags: ['#mitosdentales', '#cuidatuesmalte'],
    cta: 'Escríbenos cualquier duda sobre higiene diaria.',
    imageSuggestion: 'Gráfico limpio con fondo piedra y tipografía legible en Story.',
    status: 'borrador',
  },
  // Bloque 4: Conversión y contacto (16-20)
  {
    blockId: 'conversion',
    blockLabel: 'Bloque 4 · Conversión y contacto',
    platform: 'instagram',
    format: 'post',
    headline: 'Cómo llegar a nuestra clínica en el barrio de Salamanca',
    bodyText: 'Acceso cómodo en metro y opciones de aparcamiento cercano.',
    caption: 'Estamos en la zona de Velázquez, con horarios de mañana y tarde para que puedas compatibilizar tu revisión con el trabajo.',
    hashtags: ['#barriodesalamanca', '#madrid', '#citadental'],
    cta: 'Consulta ubicación y horarios en nuestra web.',
    imageSuggestion: 'Fachada luminosa de la calle arbolada frente al ventanal de la clínica.',
    status: 'borrador',
  },
  {
    blockId: 'conversion',
    blockLabel: 'Bloque 4 · Conversión y contacto',
    platform: 'facebook',
    format: 'post',
    headline: 'Reserva tu revisión general en menos de un minuto',
    bodyText: 'Indícanos si prefieres horario de mañana o de tarde y confirmamos tu hueco.',
    caption: 'Ponemos fácil dar el paso: escríbenos por el formulario web o por teléfono para elegir el día que mejor te encaje.',
    hashtags: ['#citaprevia', '#clinicadental', '#madrid'],
    cta: 'Reserva ahora desde clinicavelazquez.es.',
    imageSuggestion: 'Mostrador de madera y piedra travertino con equipo sonriente dando la bienvenida.',
    status: 'borrador',
  },
  {
    blockId: 'conversion',
    blockLabel: 'Bloque 4 · Conversión y contacto',
    platform: 'instagram',
    format: 'carrusel',
    headline: 'Qué esperar en tu primera visita paso a paso',
    bodyText: '1. Bienvenida y escucha de tus objetivos.\n2. Revisión clínica completa.\n3. Explicación clara de alternativas.',
    caption: 'Queremos que sepas exactamente cómo trabajamos antes de cruzar la puerta. Sin sorpresas y a tu ritmo.',
    hashtags: ['#primeravisita', '#clinicadentalmadrid', '#confianza'],
    cta: 'Guarda esta publicación y reserva cuando estés listo.',
    imageSuggestion: 'Secuencia de 3 fotos reales de recepción, sala de diagnóstico y conversación.',
    status: 'borrador',
  },
  {
    blockId: 'conversion',
    blockLabel: 'Bloque 4 · Conversión y contacto',
    platform: 'facebook',
    format: 'post',
    headline: '¿Tienes dudas antes de pedir cita? Te escuchamos',
    bodyText: 'Nuestro equipo de recepción te orienta sobre qué especialista necesitas.',
    caption: 'Si no sabes si necesitas una revisión general, higiene o valoración de ortodoncia, cuéntanos brevemente tu caso y te asignamos al profesional adecuado.',
    hashtags: ['#atencionalpaciente', '#velazquez', '#saludbucodental'],
    cta: 'Envíanos un mensaje desde la web o llámanos.',
    imageSuggestion: 'Foto cercana del equipo en recepción atendiendo con calma.',
    status: 'borrador',
  },
  {
    blockId: 'conversion',
    blockLabel: 'Bloque 4 · Conversión y contacto',
    platform: 'instagram',
    format: 'post',
    headline: 'Agenda abierta para las próximas semanas',
    bodyText: 'Organiza tu revisión antes de cerrar el mes.',
    caption: 'Mantener tus revisiones al día es la forma más sencilla de cuidar tu sonrisa todo el año. Te esperamos en consulta.',
    hashtags: ['#agendaabierta', '#odontologiamadrid', '#salud'],
    cta: 'Pide tu cita a través del enlace en el perfil.',
    imageSuggestion: 'Detalle cálido de la clínica con luz de tarde y planta de olivo.',
    status: 'borrador',
  },
];

export const DEMO_PRESETS: DemoPreset[] = [
  {
    id: 'demo_clinica_velazquez',
    title: 'Clínica Dental Velázquez',
    city: 'Madrid',
    imageUrl: '/src/assets/images/ejemplo_clinica_estetica_1795453444132.jpg',
    brand: {
      name: 'Clínica Dental Velázquez',
      websiteUrl: 'https://clinicavelazquez-ejemplo.es',
      sector: 'Salud y Odontología',
      valueProposition:
        'Odontología conservadora y preventiva en Madrid con diagnóstico transparente, explicaciones claras paso a paso y tiempos de consulta sin prisas.',
      services: [
        'Revisión general y odontología preventiva',
        'Higiene bucodental adaptada a sensibilidad',
        'Ortodoncia con alineadores transparentes',
        'Estética dental conservadora',
        'Implantología planificada digitalmente',
      ],
      tone: 'Cercano, sereno, médico pero comprensible (tuteo respetuoso).',
      targetAudience: 'Adultos y familias en Madrid que valoran explicaciones claras, puntualidad y trato sin prisas.',
      insufficientInfo: true,
      missingInfoQuestions: [
        '¿Trabajáis con aseguradoras médicas o solo atención privada?',
        '¿Ofrecéis horario continuo al mediodía o sábados por la mañana?',
      ],
      confirmedDetails: 'Atención privada en horario de lunes a viernes de 9:30 a 20:00 en barrio de Salamanca.',
    },
    posts: buildDemoPosts('demo_clinica_velazquez', CLINICA_SEEDS),
    events: [
      {
        id: 'ev_demo_1',
        ownerId: 'demo_user',
        businessId: 'demo_clinica_velazquez',
        postId: 'demo_clinica_velazquez_post_1',
        eventType: 'meta_publish_simulated',
        platform: 'instagram',
        status: 'ok',
        summary: 'Publicación simulada completada para Instagram Carrusel #1.',
        metaEndpointPreview: 'POST /v21.0/{ig-user-id}/media_publish',
        createdAtIso: '2026-11-23T08:40:00.000Z',
      },
      {
        id: 'ev_demo_2',
        ownerId: 'demo_user',
        businessId: 'demo_clinica_velazquez',
        postId: 'demo_clinica_velazquez_post_7',
        eventType: 'meta_publish_error_simulated',
        platform: 'facebook',
        status: 'error',
        summary: 'Fallo simulado en Facebook Feed (#190): Token de página Meta pendiente.',
        metaEndpointPreview: 'POST /v21.0/{page-id}/feed',
        createdAtIso: '2026-11-23T08:52:00.000Z',
      },
    ],
  },
  {
    id: 'demo_taller_sur',
    title: 'Taller Sur Interiorismo',
    city: 'Sevilla',
    imageUrl: '/src/assets/images/ejemplo_estudio_reformas_1795453443494.jpg',
    brand: {
      name: 'Taller Sur Interiorismo',
      websiteUrl: 'https://tallersur-ejemplo.es',
      sector: 'Arquitectura Interior y Reformas',
      valueProposition:
        'Proyectos de reforma integral e interiorismo residencial en Sevilla centrados en luz natural, materiales honestos y seguimiento de obra llave en mano.',
      services: [
        'Diseño de interiorismo residencial',
        'Dirección y seguimiento de reforma integral',
        'Selección de materiales, cerámica y carpintería',
        'Asesoría previa a compra de vivienda',
      ],
      tone: 'Editorial, cuidado, técnico accesible y artesanal.',
      targetAudience: 'Propietarios en Andalucía que reforman vivienda habitual o segunda residencia y buscan un único interlocutor.',
      insufficientInfo: true,
      missingInfoQuestions: [
        '¿Aceptáis proyectos fuera de Sevilla provincia?',
        '¿Trabajáis también locales comerciales o únicamente vivienda?',
      ],
      confirmedDetails: 'Proyectos residenciales en Sevilla y provincia; visitas de valoración previa con cita.',
    },
    posts: buildDemoPosts(
      'demo_taller_sur',
      CLINICA_SEEDS.map((seed, idx) => ({
        ...seed,
        headline:
          idx === 0
            ? 'Materiales nobles y luz natural en cada reforma'
            : idx === 1
              ? 'Planos, muestras y presupuesto desglosado antes de picar'
              : `Proyecto Taller Sur · Idea editorial ${idx + 1}`,
        bodyText: `Enfoque de interiorismo y reforma integral adaptado a viviendas en Sevilla (pieza ${idx + 1}).`,
        caption: `En Taller Sur Interiorismo cuidamos cada encuentro entre madera, cerámica y latón antes de iniciar la obra. ${seed.cta}`,
        hashtags: ['#interiorismosevilla', '#reformasintegrales', '#arquitecturainterior', '#tallersur'],
        cta: 'Solicita una primera reunión de estudio en nuestra web.',
        imageSuggestion: 'Mesa de estudio con azulejos artesanales, planos enrollados y muestras de lino con luz de tarde.',
      }))
    ),
    events: [
      {
        id: 'ev_demo_sur_1',
        ownerId: 'demo_user',
        businessId: 'demo_taller_sur',
        postId: 'demo_taller_sur_post_1',
        eventType: 'brand_extracted',
        platform: 'system',
        status: 'ok',
        summary: 'Resumen de marca extraído y validado para Taller Sur Interiorismo.',
        metaEndpointPreview: 'BEXIA_PIPELINE /brand-extract',
        createdAtIso: '2026-11-23T08:15:00.000Z',
      },
    ],
  },
  {
    id: 'demo_nomada_cafe',
    title: 'Nómada Café Tostadores',
    city: 'Barcelona',
    imageUrl: '/src/assets/images/ejemplo_tostador_cafe_1795453443688.jpg',
    brand: {
      name: 'Nómada Café Tostadores',
      websiteUrl: 'https://nomadatostadores-ejemplo.es',
      sector: 'Cafetería de Especialidad y Tueste',
      valueProposition:
        'Tueste semanal en pequeños lotes en Barcelona y barra de café filtrado para disfrutar en local o llevar en grano.',
      services: [
        'Cafetería de especialidad en barra',
        'Venta de café en grano o molido al momento',
        'Catas abiertas de fin de semana',
        'Suministro de café para oficinas y hostelería local',
      ],
      tone: 'Cercano, apasionado por el oficio, directo y urbano.',
      targetAudience: 'Amantes del café en Barcelona y pequeños negocios de hostelería que cuidan el producto.',
      insufficientInfo: false,
      missingInfoQuestions: [],
      confirmedDetails: 'Local abierto de martes a domingo en Barcelona; envíos peninsulares en pedidos web.',
    },
    posts: buildDemoPosts(
      'demo_nomada_cafe',
      CLINICA_SEEDS.map((seed, idx) => ({
        ...seed,
        headline:
          idx === 0
            ? 'Tueste semanal en pequeños lotes en Barcelona'
            : idx === 1
              ? 'Cómo molemos tu bolsa al momento según tu cafetera'
              : `Nómada Tostadores · Pieza ${idx + 1}`,
        bodyText: `Contenido para barra de especialidad, orígenes de temporada y catas semanales (publicación ${idx + 1}).`,
        caption: `Recién salido de la tostadora esta semana. Pásate por barra a probar el nuevo filtrado o pide tu bolsa molida para V60, italiana o espresso.`,
        hashtags: ['#cafedeespecialidad', '#barcelonacafe', '#tuestelocal', '#nomadacafe'],
        cta: 'Descubre los lotes disponibles en nuestra tienda online.',
        imageSuggestion: 'Barra de madera de roble con filtro cerámico humeante y cuenco de café recién tostado.',
      }))
    ),
    events: [
      {
        id: 'ev_demo_cafe_1',
        ownerId: 'demo_user',
        businessId: 'demo_nomada_cafe',
        postId: 'demo_nomada_cafe_post_1',
        eventType: 'posts_generated',
        platform: 'system',
        status: 'ok',
        summary: 'Generadas 20 publicaciones en 4 bloques para Nómada Café Tostadores.',
        metaEndpointPreview: 'BEXIA_PIPELINE /generate-20',
        createdAtIso: '2026-11-23T07:55:00.000Z',
      },
    ],
  },
];
