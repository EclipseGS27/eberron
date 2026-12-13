from pathlib import Path
s=Path('build_aaren.py').read_text().replace("name='aaren'","name='ruehnar'").replace("R='bf1822';E='ff4426';skin='ffac71';hair='713022'","R='e1c5a0';E='fce5b4';skin='dd9965';hair='22252c'").replace("G='ffb336';F='ffdf82';A='44ffff'","G='ba914f';F='ecdfa7';A='6cceae'").replace("D='29213a';K='170f21';L='71332a';T='a84a28'","D='26322f';K='151e23';L='37434a';T='687570'").replace("'8b101e'","'303532'").replace("'54201a'","'24262d'").replace("'923b1b','60211b','a04620'","'383a42','1e252a','45474d'").replace("'9b421c'","'34363e'").replace("'ae501e'","'444651'").replace("'482020'","'23292d'").replace("'86351d'","'496e53'").replace("'824032'","'344347'").replace("'55252a'","'283037'").replace("'44202a'","'293a37'")
a=s.index(' # rear generator');z=s.index(" B='head'",a)
s=s[:a]+""" # asymmetric mantle and split embroidered coat
 ring('24684e',91,104,24,22,17,16)
 sweep('24684e',[(17,55,-4,7,7),(14,84,3,10,9),(14,99,13,10,4)],8)
 sweep('303739',[(13,104,16,8,4),(15,132,17,15,5),(18,145,10,14,8)],8)
 for t in [-1,1]:
  sweep(R,[(21,46,-8,12,6),(19,65,-7,13,8),(15,91,-6,11,8),(13,101,-4,6,6)],8,t)
"""+s[z:]
s=s.replace("l(skin,[(16,160,2,2,2),(19,166,1,4,4),(21,171,1,2,2)])","l(skin,[(16,160,2,2,2),(19,166,1,4,4),(32,176,-1,.5,.5)])").replace("l(R,[(34,130","l(R if s<0 else L,[(34,130").replace("l(E,[(32,142","l(E if s<0 else T,[(32,142").replace("if s==1:\n   disc(K","if False:\n   disc(K")
a=s.index("  B='root';l(L");z=s.index(" mesh=b.data",a)
s=s[:a]+"""  if s<0:
   # carried spear aligned with forearm; clearly visible in silhouette
   B=f
   sweep('312b3a',[(s*46,8,20,2.5,2.5),(s*46,84,20,2.5,2.5),(s*46,180,20,2.5,2.5)],8)
   sweep(G,[(s*46,179,20,3,3),(s*46,187,20,4,4)],8)
   sweep('719b9e',[(s*46,185,20,2,1),(s*46,191,20,9,2),(s*46,211,20,5,2),(s*46,228,20,.2,.15)],4)
  B='root'
"""+s[z:]
s=s.replace("('cast',36)","('cast',36),('attack',24)").replace("if clip=='cast':","if clip in ('cast','attack'):")
s=s.replace("if k=='spine':y=-.28*pulse","if k=='spine':y=-.28*pulse\n     if clip=='attack' and k=='arm' and s<0:x=1.3*pulse")
Path('build_rue.py').write_text(s)
