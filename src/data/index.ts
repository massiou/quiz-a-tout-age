import type { Question } from '../types'
import maths from './maths.json'
import francais from './francais.json'
import histoireGeo from './histoire-geo.json'
import sciences from './sciences.json'
import nature from './nature.json'
import divertissement from './divertissement.json'
import sport from './sport.json'
import jeuxVideo from './jeux-video.json'
import mythologie from './mythologie.json'
import nba from './nba.json'
import musiqueClassique from './musique-classique.json'
import cuisine from './cuisine.json'
import actualite from './actualite.json'

export const QUESTIONS = [
  ...maths, ...francais, ...histoireGeo, ...sciences, ...nature, ...divertissement, ...sport, ...jeuxVideo, ...mythologie, ...nba, ...musiqueClassique, ...cuisine, ...actualite,
] as Question[]
