"""Construit le métamodèle RBF (thin-plate spline + polynôme de degré 1) exporté pour le simulateur web.
Entrées : L (m), D (m), P (-), durée simulée (ans). Sorties : Tmax (°C), PEEQ (%), Von Mises (MPa), pression de pore (MPa).
Usage : python3 build_surrogate.py <dossier CIGEO_THM_2D> <sortie.js>"""
import csv, glob, json, os, sys
import numpy as np

src, out = sys.argv[1], sys.argv[2]
LO = np.array([10.0, 0.5, 0.8, 30.0]); HI = np.array([40.0, 1.0, 1.6, 52.0])
rows = []
for f in sorted(glob.glob(os.path.join(src, 'CIGEO_T*', 'Resultats_tableau.csv'))):
    dur = float(os.path.basename(os.path.dirname(f)).split('_D')[1].split('_')[0])
    for r in csv.DictReader(open(f), delimiter=';'):
        if r['Convergence'] != 'Oui': continue
        T = float(r['Temperature_Max_C']); pe = float(r['Deformation_Plastique_PEEQ_%'])
        if T < 35 or pe <= 0: continue  # calcul sans chargement thermique effectif : écarté
        rows.append([float(r['Entraxe_L_m']), float(r['Diametre_D_m']), float(r['Puissance_P_factor']), dur,
                     T, pe, float(r['Contrainte_Mises_Max_Pa']) / 1e6, float(r['Pression_Poreuse_Max_Pa']) / 1e6])
A = np.array(rows); X = (A[:, :4] - LO) / (HI - LO); Y = A[:, 4:]
n = len(X)

def phi(r):
    with np.errstate(divide='ignore', invalid='ignore'):
        v = r * r * np.log(r)
    return np.nan_to_num(v)

def fit(Xt, y, s):
    K = phi(np.linalg.norm(Xt[:, None] - Xt[None], axis=2)) + s * np.eye(len(Xt))
    P = np.hstack([np.ones((len(Xt), 1)), Xt])
    M = np.block([[K, P], [P.T, np.zeros((5, 5))]])
    sol = np.linalg.solve(M, np.concatenate([y, np.zeros(5)]))
    return sol[:len(Xt)], sol[len(Xt):]

def pred(Xt, w, c, x):
    return phi(np.linalg.norm(x[:, None] - Xt[None], axis=2)) @ w + np.hstack([np.ones((len(x), 1)), x]) @ c

SMOOTH = 0.01
outputs = []
for j, name in enumerate(['T', 'PEEQ', 'Mises', 'Pore']):
    y = Y[:, j]; loo = np.empty(n)
    for i in range(n):
        m = np.ones(n, bool); m[i] = False
        w, c = fit(X[m], y[m], SMOOTH); loo[i] = pred(X[m], w, c, X[i:i + 1])[0]
    q2 = 1 - ((y - loo) ** 2).sum() / ((y - y.mean()) ** 2).sum()
    rmse = float(np.sqrt(((y - loo) ** 2).mean()))
    w, c = fit(X, y, SMOOTH)
    outputs.append(dict(name=name, w=np.round(w, 6).tolist(), c=np.round(c, 6).tolist(), q2=round(float(q2), 3), rmse=round(rmse, 3)))
    print(name, 'Q2_LOO=%.3f RMSE=%.3f' % (q2, rmse))

data = dict(lo=LO.tolist(), hi=HI.tolist(), X=np.round(X, 6).tolist(),
            raw=np.round(A, 4).tolist(), outputs=outputs, n=n)
with open(out, 'w') as fh:
    fh.write('// Généré par tools/build_surrogate.py à partir de %d simulations Abaqus 2D (EPFL-LMS)\n' % n)
    fh.write('window.SURROGATE = ' + json.dumps(data, separators=(',', ':')) + ';\n')
print('n =', n, '->', out)
