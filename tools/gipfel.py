# Gipfel für die Karte: Name;Höhe über Meer;Breite;Länge (Wikipedia, List of prominent / highest mountains of Switzerland) -> src/gipfel.js
# Prüft jede Lage am echten Höhenmodell (dl/dem), falls vorhanden
import math,os,sys
import numpy as np
R=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))+'/'
S=30.; LON0,LAT0=8.2,46.82
KX=math.cos(math.radians(LAT0))*111320/S; KZ=111200/S
L='''Dufourspitze;4634;45.93694;7.86694
Dom;4546;46.09389;7.85889
Liskamm;4532;45.92222;7.83556
Weisshorn;4505;46.10139;7.71583
Täschhorn;4491;46.08361;7.85722
Matterhorn;4478;45.97639;7.65861
Dent Blanche;4357;46.03417;7.61194
Nadelhorn;4327;46.10889;7.86417
Grand Combin;4309;45.9375;7.29917
Finsteraarhorn;4274;46.53722;8.12611
Castor;4225;45.92222;7.79278
Zinalrothorn;4221;46.065;7.69028
Alphubel;4206;46.06306;7.86389
Rimpfischhorn;4199;46.02333;7.88417
Aletschhorn;4194;46.465;7.99389
Strahlhorn;4190;46.01333;7.90167
Dent d’Hérens;4173;45.97;7.60528
Breithorn;4160;45.94111;7.74889
Jungfrau;4158;46.53667;7.9625
Bishorn;4151;46.11778;7.71472
Mönch;4110;46.55833;7.99722
Pollux;4089;45.92778;7.78528
Schreckhorn;4078;46.59;8.11806
Ober Gabelhorn;4063;46.03861;7.66806
Gross Fiescherhorn;4049;46.55139;8.06139
Piz Bernina;4048;46.38222;9.90806
Gross Grünhorn;4043;46.53194;8.07778
Lauteraarhorn;4042;46.58389;8.12833
Allalinhorn;4027;46.04611;7.89472
Weissmies;4013;46.12778;8.01222
Lagginhorn;4010;46.15722;8.00306
Piz Zupò;3995;46.36833;9.93139
Fletschhorn;3985;46.16806;8.00333
Eiger;3967;46.5775;8.00528
Grand Cornier;3962;46.05194;7.61139
Piz Roseg;3935;46.37361;9.88306
Bietschhorn;3934;46.39167;7.85083
Gross Wannenhorn;3906;46.49389;8.09694
Piz Palü;3899;46.37833;9.96056
Aiguille d’Argentière;3898;45.96;7.02
Ruinette;3875;45.97917;7.40028
Mont Blanc de Cheilon;3870;45.99306;7.41722
Bouquetins;3838;45.98222;7.54528
Tour Noir;3837;45.94889;7.0375
Brunegghorn;3831;46.12583;7.74556
Nesthorn;3820;46.41333;7.92611
Mont Dolent;3820;45.9225;7.04611
Balfrin;3796;46.135;7.88028
Schinhorn;3796;46.45167;7.94667
Pigne d’Arolla;3787;45.99111;7.455
Lauterbrunner Breithorn;3780;46.47861;7.87667
Piz Morteratsch;3751;46.40278;9.90167
Mont Vélan;3726;45.89167;7.25167
Le Pleureur;3704;46.01639;7.36917
Balmhorn;3697;46.425;7.69361
Wetterhorn;3690;46.63889;8.11556
Dent de Perroc;3676;46.03944;7.52306
Blüemlisalphorn;3660;46.48889;7.7725
Portjengrat;3654;46.10083;8.03472
Aiguilles Rouges d’Arolla;3644;46.05528;7.43361
Doldenhorn;3638;46.46889;7.73472
Dammastock;3630;46.64333;8.42111
Altels;3630;46.42889;7.67833
Tödi;3614;46.81111;8.91472
Barrhorn;3610;46.15583;7.73417
Les Diablons;3609;46.1425;7.67111
Piz Cambrena;3606;46.38778;9.98111
Piz Glüschaint;3594;46.3625;9.84
Tschingelhorn;3555;46.47861;7.84861
Monte Leone;3553;46.24944;8.11
Mont Gelé;3518;45.90417;7.36611
Sustenhorn;3503;46.69889;8.45528
Piz Corvatsch;3451;46.40833;9.81611
Rinderhorn;3449;46.41361;7.65417
Gspaltenhorn;3436;46.51167;7.8275
Stellihorn;3436;46.03639;8.00083
Bifertenstock;3419;46.80444;8.9575
Piz Kesch;3418;46.62139;9.87278
Fleckistock;3416;46.7075;8.4975
Piz Linard;3411;46.79889;10.07167
Rheinwaldhorn;3402;46.49361;9.04028
Fluchthorn;3399;46.89083;10.2275
Piz Calderas;3397;46.53639;9.69583
Piz Platta;3392;46.48722;9.56167
Piz Julier;3380;46.49111;9.75972
Cima di Castello;3379;46.30306;9.67694
Blinnenhorn;3374;46.42583;8.30778
Pizzo Cengalo;3369;46.295;9.60194
Piz Ela;3339;46.60194;9.7075
Mont Fort;3329;46.08111;7.31861
Oberalpstock;3328;46.74278;8.76944
Piz Buin;3312;46.84417;10.11861
Gross Schärhorn;3294;46.82722;8.82917
Muttler;3293;46.90056;10.37861
Hockenhorn;3293;46.42833;7.74417
Ritzlihorn;3277;46.63222;8.25889
Pizzo Tambo;3279;46.49694;9.28333
Basòdino;3272;46.41139;8.46861
Helsenhorn;3272;46.30472;8.19167
Clariden;3267;46.84194;8.87139
Piz Languard;3262;46.48833;9.95639
Dents du Midi;3257;46.16111;6.92333
Gross Düssi;3256;46.79167;8.8275
Sasseneire;3254;46.13861;7.52528
Wildhorn;3250;46.35583;7.36222
Ringelspitz;3247;46.89833;9.34306
Piz Ot;3246;46.54333;9.81028
Wildstrubel;3244;46.40028;7.52861
Titlis;3238;46.77194;8.43778
Ofenhorn;3235;46.38667;8.31861
Piz Vadret;3229;46.68694;9.96278
Tour Sallière;3220;46.12694;6.92472
Les Diablerets;3216;46.30389;7.18889
Piz Medel;3211;46.61833;8.91111
Piz Sesvenna;3204;46.70583;10.40278
Gross Spannort;3198;46.78667;8.52444
Pizzo Rotondo;3192;46.5175;8.46611
Scopi;3190;46.57167;8.83
Gross Windgällen;3187;46.80722;8.73222
Piz Pisoc;3173;46.74444;10.27944
Tinzenhorn;3173;46.61167;9.67111
Piz Lagrev;3165;46.44583;9.72278
Piz Quattervals;3165;46.62722;10.095
Hausstock;3158;46.87444;9.06556
Piz Terri;3149;46.6;9.03417
Flüela Schwarzhorn;3146;46.73583;9.94167
Piz Duan;3131;46.37528;9.58333
Oldenhorn;3123;46.32917;7.22167
Gross Seehorn;3122;46.88778;10.0325
Krönten;3108;46.78222;8.56944
Piz Segnas;3099;46.90778;9.23972
Flüela Wisshorn;3085;46.76222;9.96667
Bristen;3073;46.73694;8.68111
Pizzo Campo Tencia;3072;46.42972;8.72611
Hoch Ducan;3063;46.68944;9.85139
Bruschghorn;3056;46.63111;9.30667
Grand Muveran;3051;46.23722;7.12611
Gross Lohner;3048;46.46194;7.6
Bündner Vorab;3028;46.87389;9.15667
Pizzo Centrale;2999;46.57806;8.615
Piz Beverin;2998;46.6525;9.35778
Aroser Rothorn;2980;46.73778;9.61389
Piz Curvér;2972;46.60333;9.49722
Schilthorn;2970;46.5575;7.83472
Dent de Morcles;2969;46.19917;7.07556
Schesaplana;2965;47.05361;9.7075
Piz Lagalb;2959;46.43167;10.02361
Torent Alto;2952;46.34361;9.07111
Schwarzhorn;2928;46.68611;8.07556
Badus;2928;46.6225;8.66361
Eggishorn;2927;46.43139;8.09417
Glärnisch;2915;46.995;8.99528
Cristallina;2912;46.46472;8.53694
Pizol;2844;46.95917;9.38667
Weissfluh;2843;46.835;9.79528
Madrisahorn;2826;46.93111;9.87222
Sulzfluh;2818;47.0125;9.83972
Calanda;2805;46.9;9.4675
Bös Fulen;2802;46.96722;8.94583
Kärpf;2794;46.91667;9.09333
Albristhorn;2763;46.49806;7.48778
Monte Zucchero;2735;46.35417;8.71417
Pizzo di Claro;2727;46.29583;9.05556
Männliflue;2652;46.55139;7.54639
Le Catogne;2598;46.05417;7.11083
Stätzerhorn;2575;46.75583;9.51222
Giferspitz;2542;46.45111;7.35333
Hochwang;2534;46.87417;9.63306
Chaiserstock;2515;46.92833;8.72861
Säntis;2502;47.24944;9.34333
Mürtschenstock;2441;47.06944;9.14472
Altmann;2435;47.23944;9.37167
Vanil Noir;2389;46.52861;7.14833
Niesen;2362;46.64611;7.6525
Brienzer Rothorn;2350;46.78694;8.04694
Tour d’Aï;2331;46.37222;7.00056
Hinterrugg;2306;47.15361;9.30472
Hohgant;2197;46.78806;7.90194
Stockhorn;2190;46.69389;7.5375
Gridone;2188;46.12333;8.64806
Pilatus;2128;46.97389;8.24111
Schrattenfluh;2092;46.83444;7.95778
Rochers de Naye;2042;46.43194;6.97611
Moléson;2002;46.54889;7.01722
Monte Tamaro;1961;46.10389;8.86611
Speer;1951;47.18556;9.12278
Stanserhorn;1898;46.92972;8.34028
Grosser Mythen;1898;47.02972;8.68889
Rigi;1797;47.05667;8.48556
Monte Generoso;1701;45.93139;9.02
Mont Tendre;1679;46.59472;6.31
La Dôle;1677;46.425;6.09944
Kronberg;1663;47.29139;9.32944
Chasseral;1607;47.133;7.059
Chasseron;1607;46.85167;6.53861
Wildspitz;1580;47.08417;8.57778
Hasenmatt;1445;47.24194;7.45056
Mont Racine;1439;47.02194;6.81611
Napf;1408;47.00417;7.94
Mont Raimeux;1302;47.30833;7.42917
Gäbris;1251;47.38167;9.46778
Passwang;1204;47.36833;7.68222
Bürgenstock;1128;47.00028;8.39861
Bachtel;1115;47.29472;8.88639
Monte San Salvatore;912;45.97694;8.94722
Lägern;866;47.48167;8.39472'''
P=[(a,int(b),float(c),float(d)) for a,b,c,d in (l.split(';') for l in L.split('\n'))]; P.sort(key=lambda p:-p[1])
assert len({p[0] for p in P})==len(P)
if os.path.isdir(R+'dl/dem'):
  from PIL import Image
  C={}
  def tile(x,y):
    if (x,y) not in C:
      a=np.asarray(Image.open(f'{R}dl/dem/{x}_{y}.png').convert('RGB')).astype(float); C[x,y]=a[...,0]*256+a[...,1]+a[...,2]/256-32768
    return C[x,y]
  for n,h,la,lo in P:
    u=(lo+180)/360*512*256; v=(1-math.asinh(math.tan(math.radians(la)))/math.pi)/2*512*256; m=-9
    for i in range(-4,5):
      for j in range(-4,5):
        if i*i+j*j>16: continue
        a,b=int(u)+i,int(v)+j
        m=max(m,tile(a>>8,b>>8)[b&255,a&255])
    if not -260<m-h<60: print('prüfen',n,h,round(m))
q=lambda n:"'"+n+"'"
open(R+'src/gipfel.js','w').write('// Gipfel: Name, Höhe über Meer, x, z (erzeugt von tools/gipfel.py)\nexport const GIPFEL = [\n'+''.join(f'  [{q(n)}, {h}, {(lo-LON0)*KX:.0f}, {-(la-LAT0)*KZ:.0f}],\n' for n,h,la,lo in P)+'];\n')
print(len(P))
