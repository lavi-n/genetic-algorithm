delQ from frontend

delQstep = delQ/5
rnormal = 0.0
rfinal = 0.0
q from angle
make list
for i in range(-delQ,delQ+delQstep,delQstep):
    q1 = q + i //q from angle
    factor = exp(-4*i*i*math.log(2)/delQ**2)
    call final  reflectivity function for q1
    rfinal = rfinal + (call function find reflectivity corresponding to q1)*factor
    rnormal = rnormal + factor

rfinal = rfinal/rnormal


return q, rfinal




