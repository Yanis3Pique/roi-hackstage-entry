async function request(path, body) {
  const options = body === undefined ? {} : {
    method: 'POST', headers: {'Content-Type':'application/json'}, body: JSON.stringify(body)
  };
  const response = await fetch(path, options);
  if (!response.ok) throw new Error(path + ' returned HTTP ' + response.status);
  return response.json();
}
export const getClips = () => request('/api/clips');
export const createCampaign = brief => request('/api/campaigns', brief);
export const sendVote = (campaignId, clipId, verdict) =>
  request('/api/feedback', {campaignId, clipId, verdict});

export function fromEditor(editor, supplied) {
  return {...supplied, platforms:editor.platforms, paidSlots:editor.posts,
    feePerCreator:{currency:'EUR',amountMinor:Math.round(editor.price*100)},
    terms:{...supplied.terms,publishOnCreatorAccount:editor.deliverable==='own-account',
      paidAdsDays:editor.usageRights ? supplied.terms.paidAdsDays : 0}};
}
