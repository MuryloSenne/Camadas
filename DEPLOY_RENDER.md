# Deploy no Render (passo a passo)

O projeto já está configurado com `requirements.txt`, `render.yaml` e `Procfile` para subir no **Render** gratuitamente.

## 1. Subir o código para o GitHub

Crie um repositório novo no GitHub (ex.: `filamentos-3d`) e execute na pasta do projeto:

```powershell
git init
git branch -M main
git add .
git commit -m "Preparar projeto para deploy no Render"
git remote add origin https://github.com/SEU_USUARIO/filamentos-3d.git
git push -u origin main
```

> Se for a primeira vez usando Git nesta máquina, configure seu nome e e-mail antes do `commit`:
> ```powershell
> git config --global user.name "Seu Nome"
> git config --global user.email "seu@email.com"
> ```

## 2. Criar o serviço no Render

1. Acesse [https://dashboard.render.com](https://dashboard.render.com) e entre com sua conta do **GitHub**.
2. Clique em **New +** -> **Blueprint** (ou **Web Service**):
   - **Se escolher Blueprint**: selecione o repositório `filamentos-3d`. O Render lê o arquivo `render.yaml` automaticamente e cria tudo pronto.
   - **Se escolher Web Service** manualmente:
     - **Runtime**: `Python 3`
     - **Build Command**: `pip install -r requirements.txt`
     - **Start Command**: `gunicorn app:app --bind 0.0.0.0:$PORT`
     - **Instance Type**: `Free`
3. Clique em **Deploy Web Service**.

Em poucos minutos o Render vai gerar uma URL pública (ex.: `https://filamentos-3d.onrender.com`).

## Observação sobre o banco de dados (`filamentos.db`)

- No plano **Free** do Render, o disco do servidor é reiniciado sempre que há um novo deploy ou quando o serviço hiberna por inatividade.
- Você pode usar o botão **Exportar CSV** no histórico para guardar backup das suas peças, ou, se quiser banco persistente no plano pago do Render, adicionar um **Disk** montado em `/var/data` e definir a variável de ambiente:
  - `DB_PATH=/var/data/filamentos.db`
