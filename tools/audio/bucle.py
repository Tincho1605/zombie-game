# Convierte un trozo de una grabación en un bucle de 12 s sin corte: python3 bucle.py entrada segundo salida.mp3
import sys,subprocess,numpy as np
f,t0,sal=sys.argv[1:]; t0=float(t0); n=44100
x=np.frombuffer(subprocess.run(['ffmpeg','-v','error','-ss',str(t0),'-t','13.6','-i',f,'-ac','1','-ar','44100','-af','highpass=40','-f','f32le','-'],capture_output=True).stdout,np.float32)
F=int(1.5*n); P=12*n; y=x[F:F+P].copy(); k=np.linspace(0,np.pi/2,F); y[-F:]=y[-F:]*np.cos(k)+x[:F]*np.sin(k); y*=10**(-19/20)/np.sqrt((y**2).mean()); y=np.tanh(y/.9)*.9
z=np.concatenate([y[-n//10:],y,y[:n//10]]).astype(np.float32)
subprocess.run(['ffmpeg','-y','-v','error','-f','f32le','-ar','44100','-ac','1','-i','-','-b:a','96k',sal],input=z.tobytes())
