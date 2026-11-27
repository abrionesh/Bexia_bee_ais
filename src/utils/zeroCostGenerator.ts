import {
  DEFAULT_MESSAGE_TEMPLATES,
  findMatchingTemplate,
  fillTemplatePlaceholders,
} from '../data/messageTemplates';
import {
  BLOCK_DEFINITIONS,
  type BrandProfile,
  type MessageTemplateRecord,
  type PlatformType,
  type PostFormat,
  type PostItem,
} from '../types';

function slugTag(input: string): string {
  return input
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]/g, '')
    .slice(0, 24);
}

export function computeScheduleDate(index: number, baseDateStr?: string): { date: string; time: string } {
  const base = baseDateStr ? new Date(`${baseDateStr}T09:00:00`) : new Date();
  const safeBase = Number.isNaN(base.getTime()) ? new Date() : base;
  const offsetDays = Math.floor((index - 1) * 1.5) + 1;
  const target = new Date(safeBase);
  target.setDate(target.getDate() + offsetDays);
  const times = ['09:30', '12:00', '17:30', '19:00'];
  return {
    date: target.toISOString().slice(0, 10),
    time: times[(index - 1) % times.length],
  };
}

export function shiftPostsForReuse(
  sourcePosts: PostItem[],
  startDate: string,
  targetBusinessId = 'local_reused',
  targetOwnerId = 'demo_user'
): PostItem[] {
  return sourcePosts.map((post, idx) => {
    const orderIndex = post.index || idx + 1;
    const slot = computeScheduleDate(orderIndex, startDate);
    return {
      ...post,
      id: `local_p_${orderIndex}_${Date.now().toString(36).slice(-4)}`,
      businessId: targetBusinessId,
      ownerId: targetOwnerId,
      scheduledDate: slot.date,
      scheduledTime: slot.time,
      status: 'borrador',
      errorReason: '',
    };
  });
}

export function buildZeroCostCampaignPosts(
  brand: BrandProfile,
  startDate?: string,
  businessId = 'local_template',
  ownerId = 'demo_user',
  customTemplates: MessageTemplateRecord[] = DEFAULT_MESSAGE_TEMPLATES
): PostItem[] {
  const name = brand.name.trim() || 'Tu negocio';
  const sector = brand.sector.trim() || 'servicios profesionales';
  const prop = brand.valueProposition.trim() || `${name} trabaja con enfoque claro y cercano.`;
  const tone = brand.tone.trim() || 'Cercano y profesional';
  const audience = brand.targetAudience.trim() || 'personas y empresas interesadas en soluciones claras';
  const confirmed = brand.confirmedDetails.trim();
  const services =
    brand.services.length > 0
      ? brand.services
      : ['Asesoramiento inicial', 'Servicio principal a medida', 'Seguimiento continuo'];

  const brandTag = slugTag(name) || 'marca';
  const sectorTag = slugTag(sector) || 'negociolocal';
  const srvTag = slugTag(services[0]) || 'servicios';
  const baseTags = [`#${brandTag}`, `#${sectorTag}`, `#${srvTag}`, '#redesociales'];

  const srv = (i: number) => services[i % services.length];
  const extraLine = confirmed ? `\n\nDetalle confirmado: ${confirmed}` : '';

  const blueprints: {
    blockId: (typeof BLOCK_DEFINITIONS)[number]['id'];
    platform: PlatformType;
    format: PostFormat;
    headline: string;
    bodyText: string;
    caption: string;
    cta: string;
    imageSuggestion: string;
  }[] = [
    // Bloque 1: Propuesta de valor (1-5)
    {
      blockId: 'propuesta_valor',
      platform: 'instagram',
      format: 'carrusel',
      headline: `Así trabajamos en ${name}`,
      bodyText: `1. Quiénes somos en ${sector}\n2. Qué priorizamos: ${prop}\n3. Para quién: ${audience}`,
      caption: `En ${name} creemos en explicar nuestro trabajo con claridad desde el primer día. ${prop}${extraLine}`,
      cta: 'Guarda esta guía para tenerla a mano o escríbenos tus dudas.',
      imageSuggestion: `Carrusel limpio con tipografía de ${name} sobre fondo neutro y foto real de tu espacio o equipo.`,
    },
    {
      blockId: 'propuesta_valor',
      platform: 'facebook',
      format: 'post',
      headline: `Lo que define a ${name}`,
      bodyText: `${prop}\nTono y trato: ${tone}.`,
      caption: `Cuando buscas apoyo en ${sector}, la confianza nace de saber qué esperar en cada paso. En ${name} acompañamos a ${audience} con trato ${tone.toLowerCase()}.`,
      cta: 'Visita nuestra web para conocer nuestro enfoque completo.',
      imageSuggestion: 'Fotografía horizontal natural del día a día profesional sin poses forzadas.',
    },
    {
      blockId: 'propuesta_valor',
      platform: 'instagram',
      format: 'reel_guion',
      headline: `3 pilares de nuestro método en ${name}`,
      bodyText: `Escena 1: Presentación directa\nEscena 2: Cómo organizamos ${srv(0)}\nEscena 3: Cierre con invitación a preguntar`,
      caption: `Un vistazo rápido a cómo preparamos cada proyecto en ${name}, pensado para ${audience}.`,
      cta: 'Déjanos en comentarios qué tema te gustaría ver en detalle.',
      imageSuggestion: 'Vídeo corto vertical con luz natural mostrando el proceso real paso a paso.',
    },
    {
      blockId: 'propuesta_valor',
      platform: 'facebook',
      format: 'post',
      headline: `Por qué cuidamos cada detalle en ${sector}`,
      bodyText: `Enfoque principal:\n• ${prop}\n• Atención directa a ${audience}`,
      caption: `Nuestro objetivo en ${name} es ofrecer claridad y criterio práctico en ${sector}, adaptándonos a lo que necesita cada persona.${extraLine}`,
      cta: 'Consúltanos sin compromiso a través de nuestros canales habituales.',
      imageSuggestion: 'Imagen editorial luminosa con detalle de materiales o herramienta de trabajo real.',
    },
    {
      blockId: 'propuesta_valor',
      platform: 'instagram',
      format: 'historia',
      headline: `Hoy respondemos tus preguntas sobre ${name}`,
      bodyText: `Diapositiva 1: ¿En qué podemos ayudarte?\nDiapositiva 2: Caja de preguntas abierta`,
      caption: `Queremos conocer qué te interesa más sobre ${services.slice(0, 2).join(' y ')}.`,
      cta: 'Escríbenos por mensaje directo y te orientamos.',
      imageSuggestion: 'Foto en vertical de tu mesa o estudio con espacio superior para caja de preguntas.',
    },
    // Bloque 2: Servicios (6-10)
    {
      blockId: 'servicios',
      platform: 'instagram',
      format: 'carrusel',
      headline: `Servicio destacado: ${srv(0)}`,
      bodyText: `• Qué incluye\n• Cuándo conviene solicitarlo\n• Cómo empezamos en ${name}`,
      caption: `¿Estás valorando ${srv(0)}? En ${name} lo planteamos paso a paso para ${audience} con un trato ${tone.toLowerCase()}.`,
      cta: 'Escríbenos si quieres revisar tu caso.',
      imageSuggestion: 'Carrusel paso a paso con iconos sencillos y fotografía real del servicio.',
    },
    {
      blockId: 'servicios',
      platform: 'facebook',
      format: 'post',
      headline: `Cómo abordamos ${srv(1)}`,
      bodyText: `Servicio: ${srv(1)}\nDirigido a: ${audience}`,
      caption: `Cada necesidad es distinta. Por eso en ${name} estructuramos ${srv(1)} escuchando primero tus objetivos antes de proponer nada.${extraLine}`,
      cta: 'Solicita información desde nuestra web o mensaje privado.',
      imageSuggestion: 'Imagen limpia mostrando el entorno profesional o el resultado del servicio.',
    },
    {
      blockId: 'servicios',
      platform: 'instagram',
      format: 'post',
      headline: `Soluciones reales en ${sector}`,
      bodyText: services.slice(0, 4).map((s) => `· ${s}`).join('\n'),
      caption: `Estas son las líneas principales en las que trabajamos actualmente en ${name}. Todas orientadas a ${audience}.`,
      cta: 'Guarda este resumen y cuéntanos cuál encaja mejor contigo.',
      imageSuggestion: 'Diseño gráfico limpio tipo listado con 4 líneas claras y paleta de marca.',
    },
    {
      blockId: 'servicios',
      platform: 'facebook',
      format: 'post',
      headline: `Foco en ${srv(2)}`,
      bodyText: `${srv(2)} pensado para resolver dudas desde el inicio.`,
      caption: `Dentro de nuestra actividad en ${sector}, ${srv(2)} es una de las consultas más habituales en ${name}.`,
      cta: 'Escríbenos para resolver cualquier duda previa.',
      imageSuggestion: 'Fotografía cuidada del equipo atendiendo o preparando una sesión de trabajo.',
    },
    {
      blockId: 'servicios',
      platform: 'instagram',
      format: 'reel_guion',
      headline: `Qué tener claro antes de empezar con ${srv(0)}`,
      bodyText: `1. Define tu objetivo\n2. Revisa opciones disponibles\n3. Resuelve dudas en una primera toma de contacto`,
      caption: `Pequeña guía rápida de ${name} para llegar con tranquilidad a tu primera consulta sobre ${srv(0)}.`,
      cta: 'Comparte este vídeo con quien esté buscando apoyo en este tema.',
      imageSuggestion: 'Plano medio hablando a cámara con subtítulos grandes y legibles.',
    },
    // Bloque 3: Educación y comunidad (11-15)
    {
      blockId: 'educacion_comunidad',
      platform: 'instagram',
      format: 'carrusel',
      headline: `Errores habituales al valorar ${sector}`,
      bodyText: `1. Decidir sin revisar alcance\n2. No preguntar tiempos reales\n3. Dejar dudas sin aclarar`,
      caption: `Antes de dar cualquier paso, dedicar unos minutos a comparar con calma marca la diferencia. Desde ${name} te dejamos estos criterios prácticos.`,
      cta: 'Guárdalo para revisarlo con tranquilidad.',
      imageSuggestion: 'Carrusel tipográfico de alto contraste fácil de leer en móvil.',
    },
    {
      blockId: 'educacion_comunidad',
      platform: 'facebook',
      format: 'post',
      headline: `Pregunta frecuente sobre ${srv(0)}`,
      bodyText: `¿Qué debo preparar antes de contactar con ${name}?`,
      caption: `No hace falta traerlo todo cerrado: con tener clara tu necesidad principal en ${sector}, nosotros te ayudamos a ordenarlo paso a paso.`,
      cta: 'Cuéntanos tu duda en comentarios o por privado.',
      imageSuggestion: 'Foto cálida de cuaderno, ordenador o espacio de atención.',
    },
    {
      blockId: 'educacion_comunidad',
      platform: 'instagram',
      format: 'post',
      headline: `Criterio práctico para elegir bien en ${sector}`,
      bodyText: `Busca claridad en el proceso, comunicación ${tone.toLowerCase()} y seguimiento real.`,
      caption: `En ${name} apostamos por explicar cada fase con transparencia para que ${audience} tome decisiones informadas.`,
      cta: '¿Qué valoras tú más al elegir este servicio?',
      imageSuggestion: 'Fotografía minimalista con texto breve centrado y buena luz.',
    },
    {
      blockId: 'educacion_comunidad',
      platform: 'facebook',
      format: 'post',
      headline: `Checklist antes de solicitar ${srv(1)}`,
      bodyText: `• Objetivo principal\n• Preferencia de horario\n• Canal de contacto`,
      caption: `Si tienes en mente trabajar ${srv(1)}, repasar estos tres puntos agiliza mucho la primera valoración.${extraLine}`,
      cta: 'Guarda esta lista o consúltanos por mensaje.',
      imageSuggestion: 'Gráfico sencillo estilo lista de verificación sobre fondo claro.',
    },
    {
      blockId: 'educacion_comunidad',
      platform: 'instagram',
      format: 'historia',
      headline: `Encuesta rápida para nuestra comunidad`,
      bodyText: `¿Sobre qué prefieres el próximo contenido?\nA) ${srv(0)}\nB) ${srv(1)}`,
      caption: `Preparamos las próximas publicaciones según lo que más te ayude.`,
      cta: 'Vota en la encuesta o envíanos tu tema por mensaje.',
      imageSuggestion: 'Fondo liso de marca con sticker de encuesta centrado.',
    },
    // Bloque 4: Conversión y contacto (16-20)
    {
      blockId: 'conversion',
      platform: 'instagram',
      format: 'post',
      headline: `¿Hablamos sobre tu caso en ${name}?`,
      bodyText: `Analizamos cómo encajan ${services.slice(0, 2).join(' y ')} en lo que buscas.`,
      caption: `Si estás pensando en dar el paso con ${srv(0)}, puedes escribirnos para orientarte sin compromiso.${extraLine}`,
      cta: 'Envíanos un mensaje directo o entra en nuestra web.',
      imageSuggestion: 'Foto acogedora de recepción o espacio de trabajo invitando al contacto.',
    },
    {
      blockId: 'conversion',
      platform: 'facebook',
      format: 'post',
      headline: `Cómo solicitar tu cita o consulta en ${name}`,
      bodyText: `1. Escríbenos por nuestro canal habitual\n2. Cuéntanos brevemente qué necesitas\n3. Acordamos la mejor opción`,
      caption: `Ponemos fácil el primer contacto para ${audience}. Sin complicaciones ni compromiso previo.`,
      cta: 'Consulta los detalles en nuestra web oficial.',
      imageSuggestion: 'Imagen clara con los pasos de contacto en tipografía legible.',
    },
    {
      blockId: 'conversion',
      platform: 'instagram',
      format: 'carrusel',
      headline: `Primer contacto con ${name}: qué esperar`,
      bodyText: `Diapositiva 1: Escucha inicial\nDiapositiva 2: Revisión de opciones (${srv(0)})\nDiapositiva 3: Siguiente paso claro`,
      caption: `Queremos que sepas exactamente cómo funciona nuestra primera atención antes de escribirnos.`,
      cta: 'Escríbenos cuando quieras empezar.',
      imageSuggestion: 'Carrusel limpio en 3 pantallas mostrando claridad y cercanía.',
    },
    {
      blockId: 'conversion',
      platform: 'facebook',
      format: 'post',
      headline: `Atención personalizada para ${audience}`,
      bodyText: `${name} · ${sector}\n${prop}`,
      caption: `Seguimos atendiendo consultas sobre ${services.slice(0, 3).join(', ')}. Si tienes dudas sobre cuál se adapta mejor a ti, consúltanos.`,
      cta: 'Ponte en contacto desde el enlace de nuestra web.',
      imageSuggestion: 'Fotografía horizontal representativa del negocio con encuadre amplio.',
    },
    {
      blockId: 'conversion',
      platform: 'instagram',
      format: 'historia',
      headline: `Enlace directo a nuestra web`,
      bodyText: `Toda la información verificada de ${name} en un clic.`,
      caption: `Revisa nuestros servicios y formas de contacto en nuestra página web.`,
      cta: 'Pulsa el enlace para visitar nuestra web.',
      imageSuggestion: 'Imagen vertical elegante con espacio inferior libre para el enlace.',
    },
  ];

  return blueprints.map((bp, i) => {
    const index = i + 1;
    const block = BLOCK_DEFINITIONS.find((b) => b.id === bp.blockId) || BLOCK_DEFINITIONS[0];
    const slot = computeScheduleDate(index, startDate);

    // Si hay una plantilla exacta en catálogo personalizado para red + formato + bloque, aplicamos su estructura y variante
    const exactMatch = customTemplates.find(
      (t) =>
        t.active &&
        t.platform === bp.platform &&
        t.format === bp.format &&
        t.blockId === bp.blockId
    );
    const tpl = exactMatch || findMatchingTemplate(customTemplates, bp.platform, bp.format, bp.blockId);
    const useCustomTpl = Boolean(exactMatch && i % 2 === 0);
    const variantIdx = i % Math.max(1, tpl.variants.length || 1);
    const chosenVariant = tpl.variants[variantIdx] || tpl.skeletonCaption;

    const headline = useCustomTpl
      ? fillTemplatePlaceholders(tpl.skeletonHeadline, brand, i)
      : bp.headline;
    const bodyText = useCustomTpl
      ? fillTemplatePlaceholders(tpl.skeletonBody, brand, i)
      : bp.bodyText;
    const caption = useCustomTpl
      ? `${fillTemplatePlaceholders(chosenVariant, brand, i)}${extraLine}`
      : bp.caption;
    const cta = useCustomTpl ? fillTemplatePlaceholders(tpl.skeletonCta, brand, i) : bp.cta;

    return {
      id: `local_p_${index}`,
      businessId,
      ownerId,
      index,
      blockId: bp.blockId,
      blockLabel: block.label,
      platform: bp.platform,
      format: bp.format,
      headline: headline.slice(0, 240),
      bodyText: bodyText.slice(0, 2000),
      caption: caption.slice(0, 2500),
      hashtags: baseTags,
      cta: cta.slice(0, 280),
      imageSuggestion: bp.imageSuggestion.slice(0, 800),
      scheduledDate: slot.date,
      scheduledTime: slot.time,
      status: 'borrador',
      errorReason: '',
      metaReadyPayload: {
        endpoint:
          bp.platform === 'instagram'
            ? 'POST /v21.0/{ig-user-id}/media'
            : 'POST /v21.0/{page-id}/feed',
        channel: bp.platform,
        publishMode: 'simulated',
        readyForGraphApi: true,
      },
    };
  });
}
