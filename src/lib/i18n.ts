import type { Language } from '../types/models';

export interface Translations {
  appName: string;
  tagline: string;
  heroTitle: string;
  heroSubtitle: string;
  signInGoogle: string;
  signOut: string;
  signingIn: string;
  nav: {
    feed: string;
    discover: string;
    videos: string;
    messages: string;
    communities: string;
    ai: string;
    notifications: string;
    live: string;
    profile: string;
    settings: string;
    admin: string;
  };
  feed: {
    chronological: string;
    personalized: string;
    composerPlaceholder: string;
    publish: string;
    publishing: string;
    addMedia: string;
    aiAssist: string;
    checkModeration: string;
    emptyTitle: string;
    emptySubtitle: string;
    comments: string;
    commentPlaceholder: string;
    send: string;
    save: string;
    saved: string;
    repost: string;
    share: string;
    report: string;
    translate: string;
    summarize: string;
    sponsored: string;
    createStory: string;
    stories: string;
    loadMore: string;
    poll: string;
    reply: string;
    loadImage: string;
    loadVideo: string;
  };
  common: {
    search: string;
    cancel: string;
    close: string;
    confirm: string;
    delete: string;
    edit: string;
    follow: string;
    following: string;
    join: string;
    leave: string;
    loading: string;
    error: string;
    offline: string;
    installApp: string;
    lightMode: string;
    darkMode: string;
    verified: string;
    create: string;
    noResults: string;
    back: string;
    dataSaver: string;
    dataSaverOn: string;
    dataSaverOff: string;
    voiceNote: string;
  };
}

export const TRANSLATIONS: Record<Language, Translations> = {
  pt: {
    appName: 'BussuDjuntu',
    tagline: 'Ecossistema Bussu · Guiné-Bissau & Mundo',
    heroTitle: 'Conecte vozes, culturas e ideias num só pulso.',
    heroSubtitle:
      'Uma rede social rápida, minimalista e inteligente para partilhar momentos, comunidades, vídeos curtos e conversas em tempo real.',
    signInGoogle: 'Entrar com Google',
    signOut: 'Terminar sessão',
    signingIn: 'A autenticar...',
    nav: {
      feed: 'Feed',
      discover: 'Descobrir',
      videos: 'Vídeos',
      messages: 'Mensagens',
      communities: 'Comunidades',
      ai: 'BussuDjuntu AI',
      notifications: 'Notificações',
      live: 'Em Direto',
      profile: 'Perfil',
      settings: 'Segurança',
      admin: 'Administração',
    },
    feed: {
      chronological: 'Cronológico',
      personalized: 'Personalizado',
      composerPlaceholder: 'Partilhe uma ideia, momento ou notícia...',
      publish: 'Publicar',
      publishing: 'A publicar...',
      addMedia: 'Multimédia',
      aiAssist: 'Assistente IA',
      checkModeration: 'Verificar texto',
      emptyTitle: 'Ainda sem publicações',
      emptySubtitle: 'Inicie a conversa no BussuDjuntu publicando o primeiro texto, fotografia ou vídeo.',
      comments: 'Comentários',
      commentPlaceholder: 'Escreva um comentário...',
      send: 'Enviar',
      save: 'Guardar',
      saved: 'Guardado',
      repost: 'Repostar',
      share: 'Partilhar',
      report: 'Denunciar',
      translate: 'Traduzir',
      summarize: 'Resumir',
      sponsored: 'Patrocinado',
      createStory: 'Criar story',
      stories: 'Stories',
      loadMore: 'Carregar mais publicações',
      poll: 'Enquete',
      reply: 'Responder',
      loadImage: 'Tocar para carregar imagem',
      loadVideo: 'Tocar para carregar vídeo',
    },
    common: {
      search: 'Pesquisar pessoas, temas, #hashtags...',
      cancel: 'Cancelar',
      close: 'Fechar',
      confirm: 'Confirmar',
      delete: 'Eliminar',
      edit: 'Editar',
      follow: 'Seguir',
      following: 'A seguir',
      join: 'Participar',
      leave: 'Sair',
      loading: 'A carregar...',
      error: 'Ocorreu um erro',
      offline: 'Sem ligação — modo offline ativo',
      installApp: 'Instalar aplicação',
      lightMode: 'Modo claro',
      darkMode: 'Modo escuro',
      verified: 'Verificado',
      create: 'Criar',
      noResults: 'Sem resultados encontrados',
      back: 'Voltar',
      dataSaver: 'Economia de dados',
      dataSaverOn: 'Economia ativa',
      dataSaverOff: 'Rede normal',
      voiceNote: 'Nota de voz',
    },
  },
  gcr: {
    appName: 'BussuDjuntu',
    tagline: 'Ecossistema Bussu · Guiné-Bissau ku Mundu',
    heroTitle: 'Djunta boz, kultura ku ideias na un só pulsu.',
    heroSubtitle:
      'Un rede sosial rapidu, bunitu i intiligenti pa partilha momentus, komunidadi, vídius kurtu ku konbersa naora.',
    signInGoogle: 'Ientra ku Google',
    signOut: 'Sai di seson',
    signingIn: 'Ta ientra...',
    nav: {
      feed: 'Feed',
      discover: 'Diskubri',
      videos: 'Vídius',
      messages: 'Mensajen',
      communities: 'Komunidadi',
      ai: 'BussuDjuntu AI',
      notifications: 'Avizu',
      live: 'Na Diretu',
      profile: 'Perfil',
      settings: 'Siguransa',
      admin: 'Admin',
    },
    feed: {
      chronological: 'Más nobu',
      personalized: 'Pa bo',
      composerPlaceholder: 'Partilha un ideia, momentu o notísia...',
      publish: 'Publika',
      publishing: 'Ta publika...',
      addMedia: 'Fotu/Vídiu',
      aiAssist: 'Ajudanti IA',
      checkModeration: 'Djobe testu',
      emptyTitle: 'Inda ka ten publikason',
      emptySubtitle: 'Kumesa konbersa na BussuDjuntu: publika purmeru testu, fotu o vídiu.',
      comments: 'Komentárius',
      commentPlaceholder: 'Skirbi un komentáriu...',
      send: 'Manda',
      save: 'Guarda',
      saved: 'Guardadu',
      repost: 'Reposta',
      share: 'Partilha',
      report: 'Denunsia',
      translate: 'Traduzi',
      summarize: 'Rezumi',
      sponsored: 'Patrosinadu',
      createStory: 'Kria story',
      stories: 'Stories',
      loadMore: 'Puxa más publikason',
      poll: 'Enketi',
      reply: 'Respondi',
      loadImage: 'Toka pa abri fotu',
      loadVideo: 'Toka pa abri vídiu',
    },
    common: {
      search: 'Buska djintis, temas, #hashtags...',
      cancel: 'Kansela',
      close: 'Fitxa',
      confirm: 'Konfirma',
      delete: 'Paga',
      edit: 'Muda',
      follow: 'Sigi',
      following: 'Ta sigi',
      join: 'Ientra',
      leave: 'Sai',
      loading: 'Ta karega...',
      error: 'Akonisi un erru',
      offline: 'Sen internet — modu offline ativu',
      installApp: 'Instala app',
      lightMode: 'Modu klaru',
      darkMode: 'Modu sukuru',
      verified: 'Verifikadu',
      create: 'Kria',
      noResults: 'Ka atxa nada',
      back: 'Volta',
      dataSaver: 'Pupa mega',
      dataSaverOn: 'Pupa mega ativu',
      dataSaverOff: 'Rede normal',
      voiceNote: 'Nota di boz',
    },
  },
  fr: {
    appName: 'BussuDjuntu',
    tagline: 'Écosystème Bussu · Guinée-Bissau & Monde',
    heroTitle: 'Connectez voix, cultures et idées en un seul rythme.',
    heroSubtitle:
      'Un réseau social rapide, minimaliste et intelligent pour partager moments, communautés, vidéos courtes et discussions en temps réel.',
    signInGoogle: 'Continuer avec Google',
    signOut: 'Déconnexion',
    signingIn: 'Connexion...',
    nav: {
      feed: 'Fil',
      discover: 'Découvrir',
      videos: 'Vidéos',
      messages: 'Messages',
      communities: 'Communautés',
      ai: 'BussuDjuntu AI',
      notifications: 'Notifications',
      live: 'En Direct',
      profile: 'Profil',
      settings: 'Sécurité',
      admin: 'Admin',
    },
    feed: {
      chronological: 'Chronologique',
      personalized: 'Personnalisé',
      composerPlaceholder: 'Partagez une idée, un moment ou une actualité...',
      publish: 'Publier',
      publishing: 'Publication...',
      addMedia: 'Média',
      aiAssist: 'Assistant IA',
      checkModeration: 'Vérifier',
      emptyTitle: 'Aucune publication pour le moment',
      emptySubtitle: 'Lancez la conversation sur BussuDjuntu en publiant le premier contenu.',
      comments: 'Commentaires',
      commentPlaceholder: 'Écrire un commentaire...',
      send: 'Envoyer',
      save: 'Enregistrer',
      saved: 'Enregistré',
      repost: 'Republier',
      share: 'Partager',
      report: 'Signaler',
      translate: 'Traduire',
      summarize: 'Résumer',
      sponsored: 'Sponsorisé',
      createStory: 'Nouvelle story',
      stories: 'Stories',
      loadMore: 'Charger plus de publications',
      poll: 'Sondage',
      reply: 'Répondre',
      loadImage: 'Toucher pour charger l’image',
      loadVideo: 'Toucher pour charger la vidéo',
    },
    common: {
      search: 'Rechercher personnes, sujets, #hashtags...',
      cancel: 'Annuler',
      close: 'Fermer',
      confirm: 'Confirmer',
      delete: 'Supprimer',
      edit: 'Modifier',
      follow: 'Suivre',
      following: 'Abonné',
      join: 'Rejoindre',
      leave: 'Quitter',
      loading: 'Chargement...',
      error: 'Une erreur est survenue',
      offline: 'Hors ligne — mode hors connexion actif',
      installApp: 'Installer l’application',
      lightMode: 'Mode clair',
      darkMode: 'Mode sombre',
      verified: 'Vérifié',
      create: 'Créer',
      noResults: 'Aucun résultat trouvé',
      back: 'Retour',
      dataSaver: 'Économie de données',
      dataSaverOn: 'Économie active',
      dataSaverOff: 'Réseau normal',
      voiceNote: 'Note vocale',
    },
  },
  en: {
    appName: 'BussuDjuntu',
    tagline: 'Bussu Ecosystem · Guinea-Bissau & World',
    heroTitle: 'Connect voices, culture, and ideas in one pulse.',
    heroSubtitle:
      'A fast, minimalist, intelligent social network built for real-time conversations, communities, short videos, and shared moments.',
    signInGoogle: 'Continue with Google',
    signOut: 'Sign out',
    signingIn: 'Signing in...',
    nav: {
      feed: 'Feed',
      discover: 'Discover',
      videos: 'Videos',
      messages: 'Messages',
      communities: 'Communities',
      ai: 'BussuDjuntu AI',
      notifications: 'Notifications',
      live: 'Live',
      profile: 'Profile',
      settings: 'Safety',
      admin: 'Admin',
    },
    feed: {
      chronological: 'Chronological',
      personalized: 'For You',
      composerPlaceholder: 'Share an idea, moment, or update...',
      publish: 'Publish',
      publishing: 'Publishing...',
      addMedia: 'Media',
      aiAssist: 'AI Assist',
      checkModeration: 'Check text',
      emptyTitle: 'No posts yet',
      emptySubtitle: 'Start the conversation on BussuDjuntu with the first text, photo, or video.',
      comments: 'Comments',
      commentPlaceholder: 'Write a comment...',
      send: 'Send',
      save: 'Save',
      saved: 'Saved',
      repost: 'Repost',
      share: 'Share',
      report: 'Report',
      translate: 'Translate',
      summarize: 'Summarize',
      sponsored: 'Sponsored',
      createStory: 'New story',
      stories: 'Stories',
      loadMore: 'Load more posts',
      poll: 'Poll',
      reply: 'Reply',
      loadImage: 'Tap to load image',
      loadVideo: 'Tap to load video',
    },
    common: {
      search: 'Search people, topics, #hashtags...',
      cancel: 'Cancel',
      close: 'Close',
      confirm: 'Confirm',
      delete: 'Delete',
      edit: 'Edit',
      follow: 'Follow',
      following: 'Following',
      join: 'Join',
      leave: 'Leave',
      loading: 'Loading...',
      error: 'Something went wrong',
      offline: 'Offline — using cached shell',
      installApp: 'Install app',
      lightMode: 'Light mode',
      darkMode: 'Dark mode',
      verified: 'Verified',
      create: 'Create',
      noResults: 'No results found',
      back: 'Back',
      dataSaver: 'Data saver',
      dataSaverOn: 'Data saver on',
      dataSaverOff: 'Standard data',
      voiceNote: 'Voice note',
    },
  },
};

export function getT(lang: Language): Translations {
  return TRANSLATIONS[lang] || TRANSLATIONS.pt;
}

export function formatRelativeTime(ms: number | undefined, lang: Language): string {
  if (!ms) return '';
  const diffSec = Math.max(1, Math.floor((Date.now() - ms) / 1000));
  if (diffSec < 60) return lang === 'en' ? 'now' : lang === 'gcr' ? 'naora' : 'agora';
  const mins = Math.floor(diffSec / 60);
  if (mins < 60) return `${mins}m`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h`;
  const days = Math.floor(hrs / 24);
  if (days < 30) return `${days}d`;
  return new Date(ms).toLocaleDateString(lang === 'fr' ? 'fr-FR' : lang === 'en' ? 'en-US' : 'pt-PT', {
    month: 'short',
    day: 'numeric',
  });
}

export function extractHashtags(text: string): string[] {
  const matches = text.match(/#[\p{L}\p{N}_]{2,32}/gu) || [];
  return Array.from(new Set(matches.map((m) => m.toLowerCase()))).slice(0, 10);
}
