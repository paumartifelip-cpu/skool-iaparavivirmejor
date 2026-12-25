// Versiones de las acciones para usar desde el navegador: si el servidor devuelve un error esperado,
// lo lanzan como Error con el mensaje legible (también en producción).
import * as A from "@/lib/courses/actions";
import * as C from "@/lib/rewards/coin-actions";
import * as K from "@/lib/rewards/club-actions";
import { isActionFailure, type ActionFailure } from "@/lib/core/errors";
import * as G from "@/lib/game/game-actions";
import * as M from "@/lib/rewards/quest-actions";
import * as Q from "@/lib/courses/quiz-actions";
import * as S from "@/lib/community/social-actions";
import * as L from "@/lib/auth/login-link-actions";
import * as B from "@/lib/billing/admin-actions";
import * as I from "@/lib/courses/inbox-actions";
import { CERRADO, mirando } from "@/lib/core/mirar";
import { isStaleVersion, reloadForNewVersion } from "@/lib/core/stale-version";

function unwrap<Args extends unknown[], R>(fn: (...a: Args) => Promise<R>) {
  return async (...a: Args): Promise<Exclude<R, ActionFailure>> => {
    // En la muestra de la escuela (/mirar) se mira, no se toca: ninguna acción llega al servidor
    if (mirando()) {
      window.dispatchEvent(new Event(CERRADO));
      throw new Error("Esto se abre cuando eres alumno.");
    }
    let r: R;
    try {
      r = await fn(...a);
    } catch (e) {
      // Sin conexión el navegador da un error en inglés («Failed to fetch»): mejor uno que se entienda
      // Hay una versión nueva publicada y esta página es de la anterior: se recarga sola
      if (isStaleVersion(e)) {
        reloadForNewVersion();
        throw new Error("Hay una versión nueva de la escuela. Recargando la página…");
      }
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
export const completeLesson = unwrap(A.completeLesson);
export const toggleWatchlist = unwrap(A.toggleWatchlist);
export const reorderCourses = unwrap(A.reorderCourses);
export const reorderCourseTree = unwrap(A.reorderCourseTree);
export const patchLesson = unwrap(A.patchLesson);
export const readVideoLinks = unwrap(I.readVideoLinks);
export const publishVideos = unwrap(I.publishVideos);
export const removeHungVideos = unwrap(I.removeHungVideos);
export const setVideoSkipped = unwrap(I.setVideoSkipped);

export const openNotifications = unwrap(S.openNotifications);
export const savePost = unwrap(S.savePost);
export const deletePost = unwrap(S.deletePost);
export const togglePin = unwrap(S.togglePin);
export const toggleLike = unwrap(S.toggleLike);
export const sharePost = unwrap(S.sharePost);
export const addComment = unwrap(S.addComment);
export const deleteComment = unwrap(S.deleteComment);
export const saveEvent = unwrap(S.saveEvent);
export const deleteEvent = unwrap(S.deleteEvent);
export const saveEventTopic = unwrap(S.saveEventTopic);
export const scheduleMondayClass = unwrap(S.scheduleMondayClass);
export const updateProfile = unwrap(S.updateProfile);
export const changePassword = unwrap(S.changePassword);
export const addMember = unwrap(S.addMember);
export const setRole = unwrap(S.setRole);
export const resetMemberPassword = unwrap(S.resetMemberPassword);
export const memberLoginLink = unwrap(L.memberLoginLink);
export const setMemberAccess = unwrap(B.setMemberAccess);
export const removeMember = unwrap(S.removeMember);
export const updateAbout = unwrap(S.updateAbout);
export const ackCelebrations = unwrap(S.ackCelebrations);

export const saveQuiz = unwrap(Q.saveQuiz);
export const checkAnswer = unwrap(Q.checkAnswer);
export const submitQuiz = unwrap(Q.submitQuiz);

export const openChest = unwrap(M.openChest);
export const openFreeChest = unwrap(C.openFreeChest);
export const buyRescue = unwrap(C.buyRescue);
export const claimWeekly = unwrap(M.claimWeekly);
export const foundEgg = unwrap(M.foundEgg);

export const claimLevel = unwrap(G.claimLevel);
export const ackNotices = unwrap(G.ackNotices);
export const claimObjective = unwrap(G.claimObjective);

export const buyItem = unwrap(K.buyItem);
export const equipItem = unwrap(K.equipItem);
export const submitSbc = unwrap(K.submitSbc);


import * as V from "@/lib/game/vm-actions";
export const vmAttack = unwrap(V.vmAttack);
export const vmStep = unwrap(V.vmStep);
export const vmAnswer = unwrap(V.vmAnswer);
export const vmCut = unwrap(V.vmCut);
export const vmOpenPack = unwrap(V.vmOpenPack);
export const vmBuyPack = unwrap(V.vmBuyPack);
export const vmSetSquad = unwrap(V.vmSetSquad);
export const vmSeen = unwrap(V.vmSeen);
export const vmReviewQuestion = unwrap(V.vmReviewQuestion);
export const vmEditQuestion = unwrap(V.vmEditQuestion);
export const vmMoveMember = unwrap(V.vmMoveMember);
export const vmReviewMany = unwrap(V.vmReviewMany);
export const vmBuyProtector = unwrap(V.vmBuyProtector);
export const vmBuyCharacter = unwrap(V.vmBuyCharacter);
export const vmBuyBundle = unwrap(V.vmBuyBundle);
export const vmBuyExtra = unwrap(V.vmBuyExtra);
export const vmClaimAlbum = unwrap(V.vmClaimAlbum);
export const vmDuoInvite = unwrap(V.vmDuoInvite);
export const vmDuoAnswer = unwrap(V.vmDuoAnswer);
export const vmDuoLeave = unwrap(V.vmDuoLeave);
