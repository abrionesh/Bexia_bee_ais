import type {
  AdminAiConfig,
  BlockId,
  BrandProfile,
  MessageTemplateRecord,
  PlatformType,
  PostFormat,
  PostItem,
  VariantCountOption,
} from '../types';

export const DEFAULT_ADMIN_AI_CONFIG: AdminAiConfig = {
  models: [
    {
      id: 'plantilla-local',
      provider: 'local',
      modelName: 'plantilla-contextual',
      label: 'Plantillas contextuales (0 €)',
      enabled: true,
      priority: 1,
      costTier: 'gratis',
      inputRateEurPer1M: 0,
      outputRateEurPer1M: 0,
      notes: 'Extracción HTML/JSON-LD y redacción desde plantillas sin consumir APIs.',
    },
    {
      id: 'groq-llama-31-8b',
      provider: 'groq',
      modelName: 'llama-3.1-8b-instant',
      label: 'Groq · Llama 3.1 8B (Capa gratuita)',
      enabled: true,
      priority: 2,
      costTier: 'capa_gratuita',
      inputRateEurPer1M: 0,
      outputRateEurPer1M: 0,
      notes: 'Ultra rápido y gratuito con GROQ_API_KEY en el servidor (sin tarjeta).',
    },
    {
      id: 'groq-llama-33-70b',
      provider: 'groq',
      modelName: 'llama-3.3-70b-versatile',
      label: 'Groq · Llama 3.3 70B (Capa gratuita)',
      enabled: true,
      priority: 3,
      costTier: 'capa_gratuita',
      inputRateEurPer1M: 0,
      outputRateEurPer1M: 0,
      notes: 'Mayor redacción en español dentro de la capa gratuita de Groq.',
    },
    {
      id: 'openrouter-free',
      provider: 'openrouter',
      modelName: 'openrouter/free',
      label: 'OpenRouter · Enrutado gratuito (:free)',
      enabled: true,
      priority: 4,
      costTier: 'capa_gratuita',
      inputRateEurPer1M: 0,
      outputRateEurPer1M: 0,
      notes: 'Selecciona automáticamente modelos abiertos gratuitos con OPENROUTER_API_KEY.',
    },
    {
      id: 'gemini-31-flash-lite',
      provider: 'gemini',
      modelName: 'gemini-3.1-flash-lite',
      label: 'Gemini 3.1 Flash-Lite (Económico)',
      enabled: true,
      priority: 5,
      costTier: 'economico',
      inputRateEurPer1M: 0.069,
      outputRateEurPer1M: 0.276,
      notes: 'Opción Gemini de menor coste por millón de tokens.',
    },
    {
      id: 'gemini-4-hydrogen',
      provider: 'gemini',
      modelName: 'gemini-4-hydrogen',
      label: 'Gemini 4 Hydrogen (Desactivado por defecto)',
      enabled: false,
      priority: 6,
      costTier: 'premium',
      inputRateEurPer1M: 0.138,
      outputRateEurPer1M: 0.552,
      notes: 'Bloqueado por defecto para evitar gastos y agotamiento rápido de cuota.',
    },
  ],
  dailyBudgetEur: 0.25,
  localHtmlOnlyByDefault: true,
  allowPaidAiFallback: false,
  defaultVariantCount: 3,
};

export const DEFAULT_MESSAGE_TEMPLATES: MessageTemplateRecord[] = [
  {
    id: 'tpl_ig_carrusel_valor',
    platform: 'instagram',
    format: 'carrusel',
    blockId: 'propuesta_valor',
    title: 'Carrusel presentación en 3 claves',
    skeletonHeadline: 'Así trabajamos en {negocio}',
    skeletonBody: '1. Qué hacemos en {sector}\n2. Prioridad: {propuesta}\n3. Pensado para: {publico}',
    skeletonCaption: 'En {negocio} explicamos nuestro trabajo en {sector} con claridad desde el primer día. {propuesta}',
    skeletonCta: 'Guarda esta guía o escríbenos tus dudas.',
    variants: [
      'En {negocio} cuidamos cada fase de {servicio} para que {publico} tenga claridad y tranquilidad desde el primer contacto.',
      '¿Buscas apoyo en {sector} con trato {tono}? En {negocio} apostamos por {propuesta}.',
      'Antes de empezar cualquier proyecto en {negocio}, escuchamos lo que necesitas y definimos pasos claros.',
      'Tres pilares que guían nuestro día a día en {negocio}: claridad, cercanía y foco en {servicio}.',
      'Conoce nuestra forma de trabajar en {negocio}: soluciones reales en {sector} adaptadas a {publico}.',
    ],
    active: true,
  },
  {
    id: 'tpl_fb_post_valor',
    platform: 'facebook',
    format: 'post',
    blockId: 'propuesta_valor',
    title: 'Post cercano de propuesta de valor',
    skeletonHeadline: 'Lo que define a {negocio}',
    skeletonBody: '{propuesta}\nTono y trato: {tono}.',
    skeletonCaption: 'Cuando buscas apoyo en {sector}, la confianza nace de saber qué esperar en cada paso. En {negocio} acompañamos a {publico}.',
    skeletonCta: 'Visita nuestra web ({web}) para conocer nuestro enfoque completo.',
    variants: [
      'En {negocio} acompañamos a {publico} con una comunicación {tono} y centrada en resultados reales.',
      'Nuestro compromiso en {sector} es ofrecerte criterios claros antes de tomar cualquier decisión.',
      'Detrás de {negocio} hay un equipo enfocado en {servicio} sin letra pequeña ni promesas vacías.',
      '¿Qué valoran quienes confían en {negocio}? La transparencia desde la primera conversación.',
      'Descubre cómo abordamos cada consulta en {negocio} desde {web}.',
    ],
    active: true,
  },
  {
    id: 'tpl_ig_reel_valor',
    platform: 'instagram',
    format: 'reel_guion',
    blockId: 'propuesta_valor',
    title: 'Guion Reel corto de método de trabajo',
    skeletonHeadline: '3 pilares de nuestro método en {negocio}',
    skeletonBody: 'Escena 1: Presentación directa\nEscena 2: Cómo organizamos {servicio}\nEscena 3: Invitación a preguntar',
    skeletonCaption: 'Un vistazo rápido a cómo preparamos cada encargo en {negocio}, pensado para {publico}.',
    skeletonCta: 'Déjanos en comentarios qué tema te gustaría ver en detalle.',
    variants: [
      'En menos de 30 segundos te resumimos cómo empezamos a trabajar {servicio} en {negocio}.',
      'Lo primero que revisamos contigo al iniciar en {negocio} es tu necesidad concreta dentro de {sector}.',
      'Paso a paso real en {negocio}: escucha previa, propuesta clara y seguimiento cercano.',
      '¿Dudas antes de pedir información sobre {servicio}? Aquí te contamos cómo funciona nuestra primera toma de contacto.',
      'Así es un día de trabajo preparando {servicio} en {negocio}.',
    ],
    active: true,
  },
  {
    id: 'tpl_ig_historia_valor',
    platform: 'instagram',
    format: 'historia',
    blockId: 'propuesta_valor',
    title: 'Historia interactiva de dudas abiertas',
    skeletonHeadline: 'Hoy respondemos tus preguntas sobre {negocio}',
    skeletonBody: 'Diapositiva 1: ¿En qué podemos ayudarte?\nDiapositiva 2: Caja de preguntas abierta',
    skeletonCaption: 'Queremos conocer qué te interesa más sobre {servicio} en {negocio}.',
    skeletonCta: 'Escríbenos por mensaje directo y te orientamos.',
    variants: [
      'Abrimos ronda de preguntas hoy sobre {servicio}. Cuéntanos qué necesitas resolver.',
      '¿Conoces todo lo que incluye nuestra línea de {servicio}? Pregúntanos por privado.',
      'Esta semana compartimos claves prácticas de {sector} en nuestras historias.',
      'Si estás valorando {servicio}, dinos qué duda te frena más ahora mismo.',
      'Pulsa para preguntarnos disponibilidad o resolver dudas rápidas con {negocio}.',
    ],
    active: true,
  },
  {
    id: 'tpl_ig_carrusel_servicios',
    platform: 'instagram',
    format: 'carrusel',
    blockId: 'servicios',
    title: 'Carrusel desglose de servicio',
    skeletonHeadline: 'Servicio destacado: {servicio}',
    skeletonBody: '• Qué incluye\n• Cuándo conviene solicitarlo\n• Cómo empezamos en {negocio}',
    skeletonCaption: '¿Estás valorando {servicio}? En {negocio} lo planteamos paso a paso para {publico} con trato {tono}.',
    skeletonCta: 'Escríbenos si quieres revisar tu caso.',
    variants: [
      'Desglosamos {servicio} en 3 pasos claros para que sepas exactamente cómo te ayudamos en {negocio}.',
      '¿Para quién está pensado {servicio}? Principalmente para {publico} que busca claridad en {sector}.',
      'Qué conviene tener preparado antes de solicitar {servicio} en {negocio}.',
      'De la primera consulta al seguimiento posterior: así estructuramos {servicio}.',
      'Si necesitas reforzar tu día a día en {sector}, revisa cómo encaja {servicio}.',
    ],
    active: true,
  },
  {
    id: 'tpl_fb_post_servicios',
    platform: 'facebook',
    format: 'post',
    blockId: 'servicios',
    title: 'Post explicativo de servicio en Facebook',
    skeletonHeadline: 'Cómo abordamos {servicio}',
    skeletonBody: 'Servicio: {servicio}\nDirigido a: {publico}',
    skeletonCaption: 'Cada necesidad es distinta. Por eso en {negocio} estructuramos {servicio} escuchando primero tus objetivos antes de proponer nada.',
    skeletonCta: 'Solicita información desde {web} o por mensaje privado.',
    variants: [
      'En {negocio} adaptamos {servicio} al punto real en el que se encuentra cada persona o empresa.',
      '¿Dudas sobre si {servicio} es lo que necesitas ahora? Te ayudamos a valorarlo sin compromiso.',
      'Explicamos de forma sencilla qué cubre nuestro servicio de {servicio} dentro de {sector}.',
      'Planificar con tiempo {servicio} evita imprevistos y facilita un trabajo mucho más ordenado.',
      'Consulta en {web} los detalles prácticos sobre {servicio} en {negocio}.',
    ],
    active: true,
  },
  {
    id: 'tpl_ig_carrusel_educacion',
    platform: 'instagram',
    format: 'carrusel',
    blockId: 'educacion_comunidad',
    title: 'Carrusel errores frecuentes del sector',
    skeletonHeadline: 'Errores habituales al valorar {sector}',
    skeletonBody: '1. Decidir sin revisar alcance\n2. No preguntar tiempos reales\n3. Dejar dudas sin aclarar',
    skeletonCaption: 'Antes de dar cualquier paso en {sector}, comparar con calma marca la diferencia. Desde {negocio} te dejamos criterios prácticos.',
    skeletonCta: 'Guárdalo para revisarlo con tranquilidad.',
    variants: [
      'Tres detalles que conviene revisar antes de contratar cualquier servicio de {sector}.',
      'Preguntas clave que siempre recomendamos hacer antes de empezar con {servicio}.',
      'Cómo comparar propuestas en {sector} fijándote en el alcance real y el trato.',
      'Checklist rápido de {negocio} para preparar tu consulta con calma y sin olvidar nada.',
      'Aclaramos una de las dudas más frecuentes que recibimos sobre {servicio}.',
    ],
    active: true,
  },
  {
    id: 'tpl_fb_post_educacion',
    platform: 'facebook',
    format: 'post',
    blockId: 'educacion_comunidad',
    title: 'Post pregunta frecuente y guía útil',
    skeletonHeadline: 'Pregunta frecuente sobre {servicio}',
    skeletonBody: '¿Qué debo preparar antes de contactar con {negocio}?',
    skeletonCaption: 'No hace falta traerlo todo cerrado: con tener clara tu necesidad principal en {sector}, en {negocio} te ayudamos a ordenarlo paso a paso.',
    skeletonCta: 'Cuéntanos tu duda en comentarios o por privado.',
    variants: [
      'Hoy respondemos a una duda habitual entre {publico}: qué necesitas saber antes de solicitar {servicio}.',
      'Criterio práctico de {negocio}: claridad en cada fase y comunicación {tono} de principio a fin.',
      'Si llevas tiempo posponiendo {servicio}, empieza aclarando estos 3 puntos básicos.',
      'Compartimos una guía breve para ayudarte a decidir con calma dentro de {sector}.',
      '¿Qué otra pregunta te gustaría que resolviéramos en las próximas publicaciones?',
    ],
    active: true,
  },
  {
    id: 'tpl_ig_post_conversion',
    platform: 'instagram',
    format: 'post',
    blockId: 'conversion',
    title: 'Post directo a consulta o contacto',
    skeletonHeadline: '¿Hablamos sobre tu caso en {negocio}?',
    skeletonBody: 'Revisamos cómo encaja {servicio} en lo que buscas.\nContacto verificado en {web}',
    skeletonCaption: 'Si estás pensando en dar el paso con {servicio}, puedes escribirnos para orientarte con tranquilidad desde el inicio.',
    skeletonCta: 'Envíanos un mensaje directo o entra en {web}.',
    variants: [
      '¿Quieres valorar {servicio} para tu caso? Escríbenos y revisamos opciones sin compromiso.',
      'Estamos disponibles para resolver tus dudas iniciales sobre {servicio} en {negocio}.',
      'Da el primer paso con calma: cuéntanos qué necesitas y te indicamos cómo empezar.',
      'Toda la información oficial de {negocio} sobre {servicio} está disponible en {web}.',
      'Si prefieres trato directo y {tono}, mándanos un mensaje y coordinamos una primera valoración.',
    ],
    active: true,
  },
  {
    id: 'tpl_fb_post_conversion',
    platform: 'facebook',
    format: 'post',
    blockId: 'conversion',
    title: 'Post de conversión en 3 pasos de contacto',
    skeletonHeadline: 'Cómo solicitar información en {negocio}',
    skeletonBody: '1. Escríbenos por nuestro canal habitual\n2. Cuéntanos brevemente qué necesitas\n3. Acordamos la mejor opción',
    skeletonCaption: 'Ponemos fácil el primer contacto para {publico}. Sin complicaciones ni compromiso previo.',
    skeletonCta: 'Consulta los detalles en {web}.',
    variants: [
      'Te contamos en tres pasos sencillos cómo ponerte en contacto con {negocio}.',
      'Atención directa para {publico} interesada en {servicio}. Escríbenos cuando mejor te venga.',
      'Si buscas asesoramiento claro en {sector}, solicita tu primera toma de contacto en {web}.',
      'Respondemos consultas sobre {servicio} de forma cercana y ordenada.',
      'Accede directamente a nuestros canales de contacto verificados desde {web}.',
    ],
    active: true,
  },
];

export function fillTemplatePlaceholders(
  rawText: string,
  brand: BrandProfile,
  serviceIdx = 0
): string {
  const name = brand.name.trim() || 'Tu negocio';
  const sector = brand.sector.trim() || 'servicios profesionales';
  const prop = brand.valueProposition.trim() || `${name} trabaja con enfoque claro y cercano.`;
  const tone = brand.tone.trim() || 'cercano y profesional';
  const audience = brand.targetAudience.trim() || 'clientes que buscan soluciones claras';
  const services =
    brand.services.length > 0
      ? brand.services
      : ['asesoramiento inicial', 'servicio principal', 'seguimiento'];
  const service = services[serviceIdx % services.length];
  const web = brand.websiteUrl.trim() || 'nuestra web';
  const confirmed = brand.confirmedDetails.trim();

  return rawText
    .replaceAll('{negocio}', name)
    .replaceAll('{sector}', sector)
    .replaceAll('{propuesta}', prop)
    .replaceAll('{servicio}', service)
    .replaceAll('{tono}', tone.toLowerCase())
    .replaceAll('{publico}', audience)
    .replaceAll('{web}', web)
    .replaceAll('{aclaraciones}', confirmed);
}

export function findMatchingTemplate(
  templates: MessageTemplateRecord[],
  platform: PlatformType,
  format: PostFormat,
  blockId: BlockId
): MessageTemplateRecord {
  const active = templates.filter((t) => t.active);
  const pool = active.length > 0 ? active : DEFAULT_MESSAGE_TEMPLATES;
  return (
    pool.find((t) => t.platform === platform && t.format === format && t.blockId === blockId) ||
    pool.find((t) => t.platform === platform && t.blockId === blockId) ||
    pool.find((t) => t.blockId === blockId) ||
    DEFAULT_MESSAGE_TEMPLATES[0]
  );
}

export interface TemplateSuggestionRow {
  variantIndex: number;
  templateTitle: string;
  headline: string;
  bodyText: string;
  caption: string;
  cta: string;
}

export function getTemplateSuggestionsForPost(
  post: Pick<PostItem, 'platform' | 'format' | 'blockId' | 'index'>,
  brand: BrandProfile,
  templates: MessageTemplateRecord[],
  variantCount: VariantCountOption
): TemplateSuggestionRow[] {
  const tpl = findMatchingTemplate(templates, post.platform, post.format, post.blockId);
  const serviceIdx = Math.max(0, post.index - 1);
  const variants = tpl.variants.length > 0 ? tpl.variants : [tpl.skeletonCaption];
  const count = Math.min(variantCount, Math.max(1, variants.length));
  const extra = brand.confirmedDetails.trim()
    ? `\n\nDato confirmado: ${brand.confirmedDetails.trim()}`
    : '';

  return variants.slice(0, count).map((variantText, idx) => ({
    variantIndex: idx + 1,
    templateTitle: tpl.title,
    headline: fillTemplatePlaceholders(tpl.skeletonHeadline, brand, serviceIdx + idx).slice(0, 240),
    bodyText: fillTemplatePlaceholders(tpl.skeletonBody, brand, serviceIdx + idx).slice(0, 2000),
    caption: `${fillTemplatePlaceholders(variantText, brand, serviceIdx + idx)}${extra}`.slice(0, 2500),
    cta: fillTemplatePlaceholders(tpl.skeletonCta, brand, serviceIdx + idx).slice(0, 280),
  }));
}
