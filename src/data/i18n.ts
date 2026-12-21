import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';

export type AppLanguage = 'pt' | 'en' | 'es' | 'fr' | 'it' | 'de';

export const LANGUAGE_STORAGE_KEY = 'fsm_br_language';

export interface LanguageOption {
  code: AppLanguage;
  name: string;
  nativeName: string;
  regionLabel: string;
  bcp47: string;
  shortTag: string;
  accentHex: string;
}

export const LANGUAGE_OPTIONS: LanguageOption[] = [
  {
    code: 'pt',
    name: 'Português (Brasil)',
    nativeName: 'Português',
    regionLabel: 'Brasil',
    bcp47: 'pt-BR',
    shortTag: 'PT-BR',
    accentHex: '#10b981',
  },
  {
    code: 'en',
    name: 'English',
    nativeName: 'English',
    regionLabel: 'International',
    bcp47: 'en-US',
    shortTag: 'EN',
    accentHex: '#38bdf8',
  },
  {
    code: 'es',
    name: 'Español',
    nativeName: 'Español',
    regionLabel: 'LATAM / España',
    bcp47: 'es-ES',
    shortTag: 'ES',
    accentHex: '#f59e0b',
  },
  {
    code: 'fr',
    name: 'Français',
    nativeName: 'Français',
    regionLabel: 'France',
    bcp47: 'fr-FR',
    shortTag: 'FR',
    accentHex: '#60a5fa',
  },
  {
    code: 'it',
    name: 'Italiano',
    nativeName: 'Italiano',
    regionLabel: 'Italia',
    bcp47: 'it-IT',
    shortTag: 'IT',
    accentHex: '#34d399',
  },
  {
    code: 'de',
    name: 'Deutsch',
    nativeName: 'Deutsch',
    regionLabel: 'Deutschland',
    bcp47: 'de-DE',
    shortTag: 'DE',
    accentHex: '#fbbf24',
  },
];

export interface AppTranslations {
  coverTopBadge: string;
  coverTopContinents: string;
  coverTopCompetitions: string;
  coverEngineTag: string;
  coverTagline: string;
  coverDescription: string;
  ctaQuickPlay: string;
  ctaChampionships: string;
  ctaSimulation: string;
  ctaAnthems: string;
  modeWorldMap: string;
  modeCareer: string;
  modePlayerCareer: string;
  modePresidentCareer: string;
  modeMuseum: string;
  modeMultiplayer: string;
  modeNews: string;
  modeCreatePlayer: string;
  modeCreateCoach: string;
  modeFootballArcade: string;
  modePlacesFavelas: string;
  modeStadiumEditor: string;
  modeClubCustomizer: string;
  modeCampus3D: string;
  modeStadiumMap: string;
  modeTraining: string;
  modeSettings: string;
  coverControlsHint: string;
  coverEnterHint: string;
  backHome: string;
  backLabel: string;
  settingsTitle: string;
  settingsSubtitle: string;
  settingsTabLanguage: string;
  settingsTabAudio: string;
  settingsTabControls: string;
  settingsTabDisplay: string;
  settingsLanguageHeading: string;
  settingsLanguageDesc: string;
  settingsActiveBadge: string;
  settingsCommentarySyncNote: string;
  settingsAudioHeading: string;
  settingsVoiceEnabled: string;
  settingsAiCommentary: string;
  settingsAiCommentaryDesc: string;
  settingsVoiceSpeed: string;
  settingsNarratorVoice: string;
  settingsAutoVoice: string;
  settingsTestVoice: string;
  settingsControlsHeading: string;
  settingsResetControls: string;
  settingsTouchAnalog: string;
  settingsAnalogSize: string;
  settingsAnalogOpacity: string;
  settingsDisplayHeading: string;
  settingsGraphicsQuality: string;
  settingsQualityHigh: string;
  settingsQualityBalanced: string;
  settingsQualityPerf: string;
  settingsDataHeading: string;
  settingsDataDesc: string;
  settingsResetAll: string;
  settingsResetConfirm: string;
  settingsResetDone: string;
  settingsSaveClose: string;
  settingsLanguageLabel: string;
  controlsModalTitle: string;
  controlsModalSubtitle: string;
  championshipsTitle: string;
  championshipsSubtitle: string;
  museumTitle: string;
  museumSubtitle: string;
  careerTitle: string;
  worldMapTitle: string;
}

const PT: AppTranslations = {
  coverTopBadge: 'EDIÇÃO MUNDIAL LICENCIADA 2026',
  coverTopContinents: '6 CONTINENTES',
  coverTopCompetitions: 'CHAMPIONS, LIBERTADORES, MUNDIAL, LIGAS NACIONAIS & 27 ESTADUAIS',
  coverEngineTag: 'MOTOR 3D PRO',
  coverTagline: 'FUTEBOL MUNDIAL REALISTA 3D',
  coverDescription:
    'Escolha qualquer clube do planeta no Mapa-Múndi 3D: jogue Campeonatos completos com taças 3D no Museu, Carreira, Simulação, todos os hinos do futebol e editor de estádios.',
  ctaQuickPlay: 'Jogar Partida Rápida',
  ctaChampionships: 'Modo Campeonato',
  ctaSimulation: 'Modo Simulação',
  ctaAnthems: 'Hinos do Futebol',
  modeWorldMap: 'Mapa-Múndi 3D',
  modeCareer: 'Carreira de Técnico',
  modePlayerCareer: 'Carreira de Jogador',
  modePresidentCareer: 'Carreira de Presidente',
  modeMuseum: 'Museu de Títulos 3D',
  modeMultiplayer: 'Online & Torneios',
  modeNews: 'Notícias & Mercado',
  modeCreatePlayer: 'Personalizar Jogador (FC)',
  modeCreateCoach: 'Personalizar Técnico 3D',
  modeFootballArcade: 'Arcade dos Clássicos',
  modePlacesFavelas: 'Favelas & Lugares',
  modeStadiumEditor: 'Editor Estádio',
  modeClubCustomizer: 'Uniformes & Escudos',
  modeCampus3D: 'Campus 3D BR',
  modeStadiumMap: 'Mapa de Estádios',
  modeTraining: 'Treino Livre 3D',
  modeSettings: 'Configurações & Idiomas',
  coverControlsHint:
    'WASD / Setas Mover · Shift Correr · J / E Passar / Trocar · Espaço / K Chutar / Desarmar · T Tática · Esc Pausar',
  coverEnterHint: 'Enter ou Espaço para iniciar',
  backHome: 'Início',
  backLabel: 'Voltar',
  settingsTitle: 'Configurações & Idiomas',
  settingsSubtitle: 'Personalize idioma do jogo, narração ao vivo, controles e desempenho 3D.',
  settingsTabLanguage: 'Idiomas',
  settingsTabAudio: 'Áudio & Narração',
  settingsTabControls: 'Controles',
  settingsTabDisplay: 'Gráficos & Dados',
  settingsLanguageHeading: 'Modo Idiomas do Jogo',
  settingsLanguageDesc:
    'Escolha o idioma principal dos menus, HUD e narração em campo. A alteração é aplicada imediatamente.',
  settingsActiveBadge: 'Ativo',
  settingsCommentarySyncNote: 'Sincronizado com a narração por voz e comentários da partida.',
  settingsAudioHeading: 'Narração & Áudio da Partida',
  settingsVoiceEnabled: 'Narração por Voz em Tempo Real',
  settingsAiCommentary: 'Narração com IA (Gemini + Voz)',
  settingsAiCommentaryDesc: 'Comentários dinâmicos e áudio realista lance a lance.',
  settingsVoiceSpeed: 'Velocidade da Narração',
  settingsNarratorVoice: 'Voz do Narrador',
  settingsAutoVoice: 'Automática (Idioma Atual)',
  settingsTestVoice: 'Testar Voz',
  settingsControlsHeading: 'Mapeamento do Teclado & Analógico',
  settingsResetControls: 'Restaurar Padrão',
  settingsTouchAnalog: 'Exibir Analógico Virtual na Tela',
  settingsAnalogSize: 'Tamanho do Analógico',
  settingsAnalogOpacity: 'Transparência',
  settingsDisplayHeading: 'Qualidade Gráfica 3D',
  settingsGraphicsQuality: 'Perfil de Renderização 3D',
  settingsQualityHigh: 'Ultra Realista',
  settingsQualityBalanced: 'Equilibrado',
  settingsQualityPerf: 'Desempenho',
  settingsDataHeading: 'Armazenamento Local',
  settingsDataDesc: 'Gerencie os saves locais de Carreira, Campeonatos e Estádios personalizados.',
  settingsResetAll: 'Limpar Todos os Saves',
  settingsResetConfirm: 'Clique novamente para confirmar',
  settingsResetDone: 'Saves locais limpos!',
  settingsSaveClose: 'Salvar e Voltar ao Jogo',
  settingsLanguageLabel: 'Idioma do Jogo',
  controlsModalTitle: 'Configuração de Controles, Idioma & Narração',
  controlsModalSubtitle:
    'Remapeie teclas, ajuste o analógico virtual, troque o idioma ou configure a voz da transmissão.',
  championshipsTitle: 'Modo Campeonato Mundial 26',
  championshipsSubtitle: 'Todos os torneios licenciados — cada campeão e elenco ficam eternizados no Museu 3D.',
  museumTitle: 'Museu de Títulos 3D',
  museumSubtitle: 'Réplicas em 3D das taças e registro permanente de cada campeão.',
  careerTitle: 'Modo Carreira',
  worldMapTitle: 'Mapa-Múndi 3D de Clubes',
};

const EN: AppTranslations = {
  coverTopBadge: 'LICENSED WORLD EDITION 2026',
  coverTopContinents: '6 CONTINENTS',
  coverTopCompetitions: 'CHAMPIONS, LIBERTADORES, WORLD CUP, NATIONAL LEAGUES & 27 STATE CUPS',
  coverEngineTag: '3D ENGINE PRO',
  coverTagline: 'REALISTIC 3D WORLD FOOTBALL',
  coverDescription:
    'Pick any club on the 3D World Globe: play full Championships with 3D trophies in the Museum, Career, Tactical Simulation, official club anthems, and stadium editor.',
  ctaQuickPlay: 'Play Quick Match',
  ctaChampionships: 'Championship Mode',
  ctaSimulation: 'Simulation Mode',
  ctaAnthems: 'Football Anthems',
  modeWorldMap: '3D World Globe',
  modeCareer: 'Manager Career',
  modePlayerCareer: 'Player Career',
  modePresidentCareer: 'President Career',
  modeMuseum: '3D Trophy Museum',
  modeMultiplayer: 'Online & Tournaments',
  modeNews: 'News & Transfers',
  modeCreatePlayer: 'Customize Player (FC)',
  modeCreateCoach: 'Customize 3D Coach',
  modeFootballArcade: 'Classics Arcade',
  modePlacesFavelas: 'Favelas & Landmarks',
  modeStadiumEditor: 'Stadium Editor',
  modeClubCustomizer: 'Kits & Crests Studio',
  modeCampus3D: '3D Football Campus',
  modeStadiumMap: 'Stadium Map',
  modeTraining: '3D Free Training',
  modeSettings: 'Settings & Languages',
  coverControlsHint:
    'WASD / Arrows Move · Shift Sprint · J / E Pass / Switch · Space / K Shoot / Tackle · T Tactics · Esc Pause',
  coverEnterHint: 'Press Enter or Space to start',
  backHome: 'Home',
  backLabel: 'Back',
  settingsTitle: 'Settings & Languages',
  settingsSubtitle: 'Customize game language, live match commentary, controls, and 3D graphics.',
  settingsTabLanguage: 'Languages',
  settingsTabAudio: 'Audio & Voice',
  settingsTabControls: 'Controls',
  settingsTabDisplay: 'Display & Data',
  settingsLanguageHeading: 'Game Language Mode',
  settingsLanguageDesc:
    'Select the interface, HUD, and live commentary language. Changes apply instantaneously.',
  settingsActiveBadge: 'Active',
  settingsCommentarySyncNote: 'Synced with live match commentary and voice synthesis.',
  settingsAudioHeading: 'Match Audio & Commentary',
  settingsVoiceEnabled: 'Live Voice Commentary',
  settingsAiCommentary: 'AI Commentary (Gemini + Voice)',
  settingsAiCommentaryDesc: 'Dynamic play-by-play narration and voice audio.',
  settingsVoiceSpeed: 'Commentary Speed',
  settingsNarratorVoice: 'Commentator Voice',
  settingsAutoVoice: 'Automatic (Current Language)',
  settingsTestVoice: 'Test Voice',
  settingsControlsHeading: 'Keyboard & Virtual Stick Mapping',
  settingsResetControls: 'Reset Defaults',
  settingsTouchAnalog: 'Show On-Screen Virtual Stick',
  settingsAnalogSize: 'Virtual Stick Size',
  settingsAnalogOpacity: 'Opacity',
  settingsDisplayHeading: '3D Visual Quality',
  settingsGraphicsQuality: '3D Rendering Profile',
  settingsQualityHigh: 'Ultra Realistic',
  settingsQualityBalanced: 'Balanced',
  settingsQualityPerf: 'Performance',
  settingsDataHeading: 'Local Save Data',
  settingsDataDesc: 'Manage local Career, Championship History, and Custom Stadium saves.',
  settingsResetAll: 'Clear All Local Saves',
  settingsResetConfirm: 'Click again to confirm',
  settingsResetDone: 'Local saves cleared!',
  settingsSaveClose: 'Save & Return to Match',
  settingsLanguageLabel: 'Game Language',
  controlsModalTitle: 'Controls, Language & Commentary Settings',
  controlsModalSubtitle:
    'Remap controls, customize the virtual stick, switch language, or adjust commentary voice.',
  championshipsTitle: 'World 26 Championship Mode',
  championshipsSubtitle: 'Every champion club and winning squad is permanently recorded in the 3D Museum.',
  museumTitle: '3D Trophy Museum',
  museumSubtitle: 'Interactive 3D trophy replicas and permanent Hall of Champions.',
  careerTitle: 'Career Mode',
  worldMapTitle: '3D World Clubs Globe',
};

const ES: AppTranslations = {
  coverTopBadge: 'EDICIÓN MUNDIAL LICENCIADA 2026',
  coverTopContinents: '6 CONTINENTES',
  coverTopCompetitions: 'CHAMPIONS, LIBERTADORES, MUNDIAL, LIGAS NACIONALES Y ESTADUALES',
  coverEngineTag: 'MOTOR 3D PRO',
  coverTagline: 'FÚTBOL MUNDIAL REALISTA 3D',
  coverDescription:
    'Elige cualquier club del planeta en el Globo 3D: juega Campeonatos completos con trofeos 3D en el Museo, Carrera, Simulación, himnos oficiales y editor de estadios.',
  ctaQuickPlay: 'Jugar Partido Rápido',
  ctaChampionships: 'Modo Campeonato',
  ctaSimulation: 'Modo Simulación',
  ctaAnthems: 'Himnos del Fútbol',
  modeWorldMap: 'Globo Mundial 3D',
  modeCareer: 'Carrera de Técnico',
  modePlayerCareer: 'Carrera de Jugador',
  modePresidentCareer: 'Carrera de Presidente',
  modeMuseum: 'Museo de Trofeos 3D',
  modeMultiplayer: 'Online y Torneos',
  modeNews: 'Noticias y Fichajes',
  modeCreatePlayer: 'Personalizar Jugador (FC)',
  modeCreateCoach: 'Personalizar Técnico 3D',
  modeFootballArcade: 'Arcade de Clásicos',
  modePlacesFavelas: 'Favelas y Lugares',
  modeStadiumEditor: 'Editor Estadio',
  modeClubCustomizer: 'Camisetas y Escudos',
  modeCampus3D: 'Campus 3D',
  modeStadiumMap: 'Mapa de Estadios',
  modeTraining: 'Entrenamiento 3D',
  modeSettings: 'Ajustes e Idiomas',
  coverControlsHint:
    'WASD / Flechas Mover · Shift Correr · J / E Pasar / Cambiar · Espacio / K Rematar · T Táctica · Esc Pausa',
  coverEnterHint: 'Enter o Espacio para iniciar',
  backHome: 'Inicio',
  backLabel: 'Volver',
  settingsTitle: 'Ajustes e Idiomas',
  settingsSubtitle: 'Personaliza el idioma del juego, narración en vivo, controles y gráficos 3D.',
  settingsTabLanguage: 'Idiomas',
  settingsTabAudio: 'Audio y Voz',
  settingsTabControls: 'Controles',
  settingsTabDisplay: 'Gráficos y Datos',
  settingsLanguageHeading: 'Modo de Idioma del Juego',
  settingsLanguageDesc:
    'Elige el idioma de los menús, HUD y narración del partido. El cambio se aplica al instante.',
  settingsActiveBadge: 'Activo',
  settingsCommentarySyncNote: 'Sincronizado con la narración y síntesis de voz.',
  settingsAudioHeading: 'Audio y Narración del Partido',
  settingsVoiceEnabled: 'Narración por Voz en Vivo',
  settingsAiCommentary: 'Narración con IA (Gemini + Voz)',
  settingsAiCommentaryDesc: 'Comentarios dinámicos jugada a jugada.',
  settingsVoiceSpeed: 'Velocidad de Narración',
  settingsNarratorVoice: 'Voz del Narrador',
  settingsAutoVoice: 'Automática (Idioma Actual)',
  settingsTestVoice: 'Probar Voz',
  settingsControlsHeading: 'Teclado y Stick Virtual',
  settingsResetControls: 'Restaurar Valores',
  settingsTouchAnalog: 'Mostrar Stick Virtual en Pantalla',
  settingsAnalogSize: 'Tamaño del Stick',
  settingsAnalogOpacity: 'Transparencia',
  settingsDisplayHeading: 'Calidad Gráfica 3D',
  settingsGraphicsQuality: 'Perfil de Renderizado 3D',
  settingsQualityHigh: 'Ultra Realista',
  settingsQualityBalanced: 'Equilibrado',
  settingsQualityPerf: 'Rendimiento',
  settingsDataHeading: 'Datos Guardados',
  settingsDataDesc: 'Administra tus partidas locales de Carrera, Campeonatos y Estadios.',
  settingsResetAll: 'Borrar Datos Locales',
  settingsResetConfirm: 'Pulsa de nuevo para confirmar',
  settingsResetDone: '¡Datos eliminados!',
  settingsSaveClose: 'Guardar y Volver',
  settingsLanguageLabel: 'Idioma del Juego',
  controlsModalTitle: 'Configuración de Controles, Idioma y Narración',
  controlsModalSubtitle:
    'Reasigna teclas, ajusta el stick virtual, cambia el idioma o configura la voz.',
  championshipsTitle: 'Modo Campeonato Mundial 26',
  championshipsSubtitle: 'Cada campeón y su plantel quedan grabados para siempre en el Museo 3D.',
  museumTitle: 'Museo de Trofeos 3D',
  museumSubtitle: 'Réplicas 3D de trofeos y archivo permanente de campeones.',
  careerTitle: 'Modo Carrera',
  worldMapTitle: 'Globo Mundial 3D de Clubes',
};

const FR: AppTranslations = {
  ...EN,
  coverTopBadge: 'ÉDITION MONDIALE SOUS LICENCE 2026',
  coverTopContinents: '6 CONTINENTS',
  coverEngineTag: 'MOTEUR 3D PRO',
  coverTagline: 'FOOTBALL MONDIAL RÉALISTE 3D',
  coverDescription:
    'Choisissez n’importe quel club sur le Globe 3D : jouez des Championnats complets avec trophées 3D au Musée, Carrière, Simulation, hymnes et éditeur de stades.',
  ctaQuickPlay: 'Match Rapide',
  ctaChampionships: 'Mode Championnat',
  ctaSimulation: 'Mode Simulation',
  ctaAnthems: 'Hymnes du Football',
  modeWorldMap: 'Globe Mondial 3D',
  modeCareer: 'Carrière Manager',
  modePlayerCareer: 'Carrière Joueur',
  modePresidentCareer: 'Carrière Président',
  modeMuseum: 'Musée des Trophées 3D',
  modeMultiplayer: 'En Ligne & Tournois',
  modeNews: 'Actualités & Transferts',
  modeCreatePlayer: 'Personnaliser Joueur (FC)',
  modeCreateCoach: 'Personnaliser Coach 3D',
  modeFootballArcade: 'Arcade des Classiques',
  modePlacesFavelas: 'Favelas & Lieux',
  modeStadiumEditor: 'Éditeur de Stade',
  modeClubCustomizer: 'Maillots & Écussons',
  modeCampus3D: 'Campus 3D',
  modeStadiumMap: 'Carte des Stades',
  modeTraining: 'Entraînement 3D',
  modeSettings: 'Paramètres & Langues',
  coverEnterHint: 'Appuyez sur Entrée ou Espace',
  backHome: 'Accueil',
  backLabel: 'Retour',
  settingsTitle: 'Paramètres & Langues',
  settingsSubtitle: 'Personnalisez la langue, les commentaires, les contrôles et les graphismes 3D.',
  settingsTabLanguage: 'Langues',
  settingsTabAudio: 'Audio & Voix',
  settingsTabControls: 'Contrôles',
  settingsTabDisplay: 'Affichage & Données',
  settingsLanguageHeading: 'Langue du Jeu',
  settingsLanguageDesc:
    'Sélectionnez la langue de l’interface et des commentaires en direct. Changement immédiat.',
  settingsActiveBadge: 'Actif',
  settingsLanguageLabel: 'Langue du Jeu',
  settingsSaveClose: 'Enregistrer et Reprendre',
  championshipsTitle: 'Mode Championnat Mondial 26',
  museumTitle: 'Musée des Trophées 3D',
  careerTitle: 'Mode Carrière',
};

const IT: AppTranslations = {
  ...EN,
  coverTopBadge: 'EDIZIONE MONDIALE CON LICENZA 2026',
  coverTopContinents: '6 CONTINENTI',
  coverEngineTag: 'MOTORE 3D PRO',
  coverTagline: 'CALCIO MONDIALE REALISTICO 3D',
  coverDescription:
    'Scegli qualsiasi club sul Globo 3D: gioca Campionati completi con trofei 3D nel Museo, Carriera, Simulazione, inni ufficiali ed editor stadi.',
  ctaQuickPlay: 'Partita Veloce',
  ctaChampionships: 'Modalità Campionato',
  ctaSimulation: 'Modalità Simulazione',
  ctaAnthems: 'Inni del Calcio',
  modeWorldMap: 'Globo Mondiale 3D',
  modeCareer: 'Carriera Allenatore',
  modePlayerCareer: 'Carriera Giocatore',
  modePresidentCareer: 'Carriera Presidente',
  modeMuseum: 'Museo dei Trofei 3D',
  modeMultiplayer: 'Online & Tornei',
  modeNews: 'Notizie & Mercato',
  modeCreatePlayer: 'Personalizza Giocatore (FC)',
  modeCreateCoach: 'Personalizza Allenatore 3D',
  modeFootballArcade: 'Arcade dei Classici',
  modePlacesFavelas: 'Favelas & Luoghi',
  modeStadiumEditor: 'Editor Stadio',
  modeClubCustomizer: 'Maglie e Stemmi',
  modeCampus3D: 'Campus 3D',
  modeStadiumMap: 'Mappa Stadi',
  modeTraining: 'Allenamento 3D',
  modeSettings: 'Impostazioni e Lingue',
  coverEnterHint: 'Premi Invio o Spazio per iniziare',
  backHome: 'Home',
  backLabel: 'Indietro',
  settingsTitle: 'Impostazioni e Lingue',
  settingsSubtitle: 'Personalizza lingua, telecronaca, controlli e qualità grafica 3D.',
  settingsTabLanguage: 'Lingue',
  settingsTabAudio: 'Audio e Voce',
  settingsTabControls: 'Controlli',
  settingsTabDisplay: 'Grafica e Dati',
  settingsLanguageHeading: 'Modalità Lingua',
  settingsLanguageDesc:
    'Seleziona la lingua dei menu e della telecronaca. Le modifiche vengono applicate subito.',
  settingsActiveBadge: 'Attivo',
  settingsLanguageLabel: 'Lingua del Gioco',
  settingsSaveClose: 'Salva e Torna al Gioco',
  championshipsTitle: 'Campionato Mondiale 26',
  museumTitle: 'Museo dei Trofei 3D',
  careerTitle: 'Modalità Carriera',
};

const DE: AppTranslations = {
  ...EN,
  coverTopBadge: 'LIZENZIERTE WELTAUSGABE 2026',
  coverTopContinents: '6 KONTINENTE',
  coverEngineTag: '3D ENGINE PRO',
  coverTagline: 'REALISTISCHER 3D-WELTFUSSBALL',
  coverDescription:
    'Wähle jeden Verein auf dem 3D-Globus: Spiele komplette Meisterschaften mit 3D-Trophäen im Museum, Karriere, Simulation, Hymnen und Stadion-Editor.',
  ctaQuickPlay: 'Schnelles Spiel',
  ctaChampionships: 'Meisterschaftsmodus',
  ctaSimulation: 'Simulationsmodus',
  ctaAnthems: 'Fußball-Hymnen',
  modeWorldMap: '3D-Weltkugel',
  modeCareer: 'Trainerkarriere',
  modePlayerCareer: 'Spielerkarriere',
  modePresidentCareer: 'Präsidentenkarriere',
  modeMuseum: '3D-Trophäenmuseum',
  modeMultiplayer: 'Online & Turniere',
  modeNews: 'News & Transfers',
  modeCreatePlayer: 'Spieler Anpassen (FC)',
  modeCreateCoach: '3D-Trainer Anpassen',
  modeFootballArcade: 'Klassiker-Arcade',
  modePlacesFavelas: 'Favelas & Orte',
  modeStadiumEditor: 'Stadion-Editor',
  modeClubCustomizer: 'Trikots & Wappen',
  modeCampus3D: '3D-Campus',
  modeStadiumMap: 'Stadionkarte',
  modeTraining: '3D-Freies Training',
  modeSettings: 'Einstellungen & Sprachen',
  coverEnterHint: 'Enter oder Leertaste zum Starten',
  backHome: 'Start',
  backLabel: 'Zurück',
  settingsTitle: 'Einstellungen & Sprachen',
  settingsSubtitle: 'Sprache, Live-Kommentar, Steuerung und 3D-Grafik anpassen.',
  settingsTabLanguage: 'Sprachen',
  settingsTabAudio: 'Audio & Stimme',
  settingsTabControls: 'Steuerung',
  settingsTabDisplay: 'Grafik & Daten',
  settingsLanguageHeading: 'Spielsprache',
  settingsLanguageDesc:
    'Wähle die Sprache für Menüs, HUD und Live-Kommentar. Änderungen werden sofort wirksam.',
  settingsActiveBadge: 'Aktiv',
  settingsLanguageLabel: 'Spielsprache',
  settingsSaveClose: 'Speichern & Zurück',
  championshipsTitle: 'Weltmeisterschafts-Modus 26',
  museumTitle: '3D-Trophäenmuseum',
  careerTitle: 'Karrieremodus',
};

export const TRANSLATIONS: Record<AppLanguage, AppTranslations> = {
  pt: PT,
  en: EN,
  es: ES,
  fr: FR,
  it: IT,
  de: DE,
};

export function getStoredLanguage(): AppLanguage {
  try {
    const raw = localStorage.getItem(LANGUAGE_STORAGE_KEY);
    if (raw === 'pt' || raw === 'en' || raw === 'es' || raw === 'fr' || raw === 'it' || raw === 'de') {
      return raw;
    }
  } catch {
    // ignore
  }
  return 'pt';
}

export function getLanguageBcp47(lang: AppLanguage): string {
  return LANGUAGE_OPTIONS.find((l) => l.code === lang)?.bcp47 ?? 'pt-BR';
}

interface LanguageContextValue {
  language: AppLanguage;
  setLanguage: (lang: AppLanguage) => void;
  t: AppTranslations;
  option: LanguageOption;
}

const LanguageContext = createContext<LanguageContextValue>({
  language: 'pt',
  setLanguage: () => {},
  t: PT,
  option: LANGUAGE_OPTIONS[0],
});

export const LanguageProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [language, setLanguageState] = useState<AppLanguage>(() => getStoredLanguage());

  const setLanguage = (lang: AppLanguage) => {
    setLanguageState(lang);
    try {
      localStorage.setItem(LANGUAGE_STORAGE_KEY, lang);
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    const opt = LANGUAGE_OPTIONS.find((l) => l.code === language) ?? LANGUAGE_OPTIONS[0];
    if (typeof document !== 'undefined') {
      document.documentElement.lang = opt.bcp47;
    }
  }, [language]);

  const value = useMemo<LanguageContextValue>(() => {
    const option = LANGUAGE_OPTIONS.find((l) => l.code === language) ?? LANGUAGE_OPTIONS[0];
    return {
      language,
      setLanguage,
      t: TRANSLATIONS[language],
      option,
    };
  }, [language]);

  return React.createElement(LanguageContext.Provider, { value }, children);
};

export function useLanguage(): LanguageContextValue {
  return useContext(LanguageContext);
}
