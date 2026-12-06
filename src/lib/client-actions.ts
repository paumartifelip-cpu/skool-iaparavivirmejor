// Versiones de las acciones para usar desde el navegador: si el servidor devuelve un error esperado,
// lo lanzan como Error con el mensaje legible (también en producción).
import * as A from "./actions";
import * as C from "./coin-actions";
import * as K from "./club-actions";
import * as W from "./world-actions";
import { isActionFailure, type ActionFailure } from "./errors";
import * as G from "./game-actions";
import * as M from "./quest-actions";
import * as Q from "./quiz-actions";
import * as S from "./social-actions";
import * as E from "./equipo-actions";

function unwrap<Args extends unknown[], R>(fn: (...a: Args) => Promise<R>) {
  return async (...a: Args): Promise<Exclude<R, ActionFailure>> => {
    let r: R;
    try {
      r = await fn(...a);
    } catch (e) {
      // Sin conexión el navegador da un error en inglés («Failed to fetch»): mejor uno que se entienda
      if (e instanceof TypeError) throw new Error("Se ha cortado la conexión a internet. Comprueba la red y vuelve a intentarlo.");
      throw e;
    }
    if (isActionFailure(r)) throw new Error(r.actionError);
    return r as Exclude<R, ActionFailure>;
  };
}

export const updateCommunity = unwrap(A.updateCommunity);
export const saveCourse = unwrap(A.saveCourse);
export const deleteCourse = unwrap(A.deleteCourse);
export const addModule = unwrap(A.addModule);
export const renameModule = unwrap(A.renameModule);
export const deleteModule = unwrap(A.deleteModule);
export const addLesson = unwrap(A.addLesson);
export const deleteLesson = unwrap(A.deleteLesson);
export const toggleLessonComplete = unwrap(A.toggleLessonComplete);
export const toggleWatchlist = unwrap(A.toggleWatchlist);
export const reorderCourses = unwrap(A.reorderCourses);
export const reorderCourseTree = unwrap(A.reorderCourseTree);
export const patchLesson = unwrap(A.patchLesson);
export const saveSpecialCard = unwrap(A.saveSpecialCard);
export const deleteSpecialCard = unwrap(A.deleteSpecialCard);
export const awardCard = unwrap(A.awardCard);

export const openNotifications = unwrap(S.openNotifications);
export const savePost = unwrap(S.savePost);
export const deletePost = unwrap(S.deletePost);
export const togglePin = unwrap(S.togglePin);
export const toggleLike = unwrap(S.toggleLike);
export const addComment = unwrap(S.addComment);
export const deleteComment = unwrap(S.deleteComment);
export const saveCategories = unwrap(S.saveCategories);
export const saveEvent = unwrap(S.saveEvent);
export const deleteEvent = unwrap(S.deleteEvent);
export const scheduleMondayClass = unwrap(S.scheduleMondayClass);
export const chooseGoal = unwrap(S.chooseGoal);
export const updateProfile = unwrap(S.updateProfile);
export const changePassword = unwrap(S.changePassword);
export const addMember = unwrap(S.addMember);
export const setRole = unwrap(S.setRole);
export const removeMember = unwrap(S.removeMember);
export const updateAbout = unwrap(S.updateAbout);
export const saveLevelNames = unwrap(S.saveLevelNames);
export const ackCelebrations = unwrap(S.ackCelebrations);

export const saveQuiz = unwrap(Q.saveQuiz);
export const checkAnswer = unwrap(Q.checkAnswer);
export const submitQuiz = unwrap(Q.submitQuiz);

export const openChest = unwrap(M.openChest);
export const openFreeChest = unwrap(C.openFreeChest);
export const buyRescue = unwrap(C.buyRescue);
export const buyPack = unwrap(C.buyPack);
export const upgradeCard = unwrap(C.upgradeCard);
export const collectCoins = unwrap(C.collectCoins);
export const claimWeekly = unwrap(M.claimWeekly);
export const foundEgg = unwrap(M.foundEgg);

export const seeRoll = unwrap(G.seeRoll);
export const playPique = unwrap(G.playPique);
export const tradeChoices = unwrap(G.tradeChoices);
export const markPiquesSeen = unwrap(G.markPiquesSeen);
export const reroll = unwrap(G.reroll);
export const build = unwrap(G.build);
export const claimTier = unwrap(G.claimTier);
export const setFrame = unwrap(G.setFrame);
export const createGang = unwrap(G.createGang);
export const joinGang = unwrap(G.joinGang);
export const leaveGang = unwrap(G.leaveGang);
export const claimGangReward = unwrap(G.claimGangReward);
export const ackNotices = unwrap(G.ackNotices);

export const buyItem = unwrap(K.buyItem);
export const equipItem = unwrap(K.equipItem);
export const seeCard = unwrap(K.seeCard);
export const submitSbc = unwrap(K.submitSbc);
export const claimWeeklyReward = unwrap(K.claimWeeklyReward);
export const donate = unwrap(W.donate);
export const conquer = unwrap(W.conquer);

export const saveEquipo = unwrap(E.saveEquipo);
export const playDuel = unwrap(E.playDuel);

import * as V from "./vm-actions";
export const vmAttack = unwrap(V.vmAttack);
export const vmStep = unwrap(V.vmStep);
export const vmAnswer = unwrap(V.vmAnswer);
export const vmOpenPack = unwrap(V.vmOpenPack);
export const vmBuyPack = unwrap(V.vmBuyPack);
export const vmSell = unwrap(V.vmSell);
export const vmBuyCopy = unwrap(V.vmBuyCopy);
export const vmUpgrade = unwrap(V.vmUpgrade);
export const vmGift = unwrap(V.vmGift);
export const vmSaveFive = unwrap(V.vmSaveFive);
export const vmSeen = unwrap(V.vmSeen);
export const vmReviewQuestion = unwrap(V.vmReviewQuestion);
export const vmEditQuestion = unwrap(V.vmEditQuestion);
export const vmMoveMember = unwrap(V.vmMoveMember);
export const vmReviewMany = unwrap(V.vmReviewMany);
export const vmBuyProtector = unwrap(V.vmBuyProtector);
export const vmBuyCharacter = unwrap(V.vmBuyCharacter);
export const vmBuyBundle = unwrap(V.vmBuyBundle);
export const vmBuyExtra = unwrap(V.vmBuyExtra);
export const vmBuyCity = unwrap(V.vmBuyCity);
export const vmClaimCities = unwrap(V.vmClaimCities);
export const vmDuoInvite = unwrap(V.vmDuoInvite);
export const vmDuoAnswer = unwrap(V.vmDuoAnswer);
export const vmDuoLeave = unwrap(V.vmDuoLeave);
